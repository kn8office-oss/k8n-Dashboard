import { createServer as createHttpServer } from "http";
import { createServer as createHttpsServer } from "https";
import fs from "fs";
import path from "path";
import next from "next";
import { Server as SocketIOServer } from "socket.io";
import { verifySessionToken, COOKIE_NAME } from "./src/lib/jwt";
import { prisma } from "./src/lib/prisma";

const dev = process.env.NODE_ENV !== "production";
const hostname = process.env.HOSTNAME || "0.0.0.0";
const port = parseInt(process.env.PORT || "3000", 10);

const app = next({ dev, hostname, port });
const handle = app.getRequestHandler();

function parseCookie(cookieHeader: string | undefined, name: string): string | null {
  if (!cookieHeader) return null;
  const match = cookieHeader
    .split(";")
    .map((c) => c.trim())
    .find((c) => c.startsWith(`${name}=`));
  if (!match) return null;
  return decodeURIComponent(match.slice(name.length + 1));
}

app.prepare().then(() => {
  const certPath = path.join(process.cwd(), "certs", "cert.pem");
  const keyPath = path.join(process.cwd(), "certs", "key.pem");
  const useHttps = fs.existsSync(certPath) && fs.existsSync(keyPath);

  const httpServer = useHttps
    ? createHttpsServer(
        {
          key: fs.readFileSync(keyPath),
          cert: fs.readFileSync(certPath),
        },
        (req, res) => handle(req, res)
      )
    : createHttpServer((req, res) => {
        handle(req, res);
      });

  const io = new SocketIOServer(httpServer, {
    path: "/api/socket",
    cors: {
      origin: true,
      credentials: true,
    },
  });

  (globalThis as unknown as { __officeflowIo: SocketIOServer }).__officeflowIo = io;

  io.use(async (socket, nextMiddleware) => {
    try {
      const token = parseCookie(socket.handshake.headers.cookie, COOKIE_NAME);
      if (!token) {
        return nextMiddleware(new Error("Unauthorized"));
      }
      const session = await verifySessionToken(token);
      if (!session) {
        return nextMiddleware(new Error("Invalid session"));
      }
      socket.data.userId = session.userId;
      socket.data.companyId = session.companyId;
      socket.data.role = session.role;
      nextMiddleware();
    } catch {
      nextMiddleware(new Error("Authentication error"));
    }
  });

  // Track active WebRTC meeting participants: roomCode -> Map<socketId, { userId, fullName, audio, video, screen }>
  const meetingRooms = new Map<
    string,
    Map<
      string,
      {
        socketId: string;
        userId: string;
        fullName: string;
        audio: boolean;
        video: boolean;
        screen: boolean;
      }
    >
  >();

  io.on("connection", async (socket) => {
    const userId = socket.data.userId as string;
    const companyId = socket.data.companyId as string;

    socket.join(`company:${companyId}`);
    socket.join(`user:${userId}`);

    // Update user lastSeenAt
    await prisma.user
      .update({
        where: { id: userId },
        data: { lastSeenAt: new Date() },
      })
      .catch(() => {});

    socket.on("presence:update", async (availability: string) => {
      const allowed = ["ONLINE", "BUSY", "IN_MEETING", "AWAY", "OFFLINE"];
      if (!allowed.includes(availability)) return;
      await prisma.user
        .update({
          where: { id: userId },
          data: { availability, lastSeenAt: new Date() },
        })
        .catch(() => {});
      io.to(`company:${companyId}`).emit("presence:changed", {
        userId,
        availability,
      });
    });

    socket.on("room:join", async (room: string) => {
      if (typeof room !== "string") return;
      if (room.startsWith("conversation:")) {
        const convId = room.slice("conversation:".length);
        const member = await prisma.conversationMember.findFirst({
          where: { conversationId: convId, userId, conversation: { companyId } },
        });
        if (member) socket.join(room);
      } else if (room.startsWith("channel:")) {
        const chId = room.slice("channel:".length);
        const ch = await prisma.channel.findFirst({
          where: {
            id: chId,
            companyId,
            OR: [
              { type: { in: ["PUBLIC", "DEPARTMENT", "PROJECT"] } },
              { members: { some: { userId } } },
            ],
          },
        });
        if (ch) socket.join(room);
      }
    });

    socket.on("room:leave", (room: string) => {
      socket.leave(room);
    });

    socket.on("typing:start", (data: { room: string; fullName: string }) => {
      socket.to(data.room).emit("typing:update", {
        room: data.room,
        userId,
        fullName: data.fullName,
        isTyping: true,
      });
    });

    socket.on("typing:stop", (data: { room: string }) => {
      socket.to(data.room).emit("typing:update", {
        room: data.room,
        userId,
        isTyping: false,
      });
    });

    // =====================================
    // WEBRTC MEETING SIGNALING
    // =====================================
    socket.on(
      "meeting:join",
      (data: { roomCode: string; fullName: string; audio: boolean; video: boolean }) => {
        const { roomCode, fullName, audio, video } = data;
        const roomKey = `meeting:${roomCode}`;
        socket.join(roomKey);

        if (!meetingRooms.has(roomCode)) {
          meetingRooms.set(roomCode, new Map());
        }
        const roomMap = meetingRooms.get(roomCode)!;

        // Send existing peers to the newly joined user
        const existingPeers = Array.from(roomMap.values());
        socket.emit("meeting:peers", existingPeers);

        const participant = {
          socketId: socket.id,
          userId,
          fullName,
          audio,
          video,
          screen: false,
        };
        roomMap.set(socket.id, participant);

        socket.to(roomKey).emit("meeting:peer-joined", participant);
      }
    );

    socket.on("webrtc:offer", (data: { targetSocketId: string; sdp: unknown }) => {
      io.to(data.targetSocketId).emit("webrtc:offer", {
        fromSocketId: socket.id,
        userId,
        sdp: data.sdp,
      });
    });

    socket.on("webrtc:answer", (data: { targetSocketId: string; sdp: unknown }) => {
      io.to(data.targetSocketId).emit("webrtc:answer", {
        fromSocketId: socket.id,
        sdp: data.sdp,
      });
    });

    socket.on("webrtc:ice-candidate", (data: { targetSocketId: string; candidate: unknown }) => {
      io.to(data.targetSocketId).emit("webrtc:ice-candidate", {
        fromSocketId: socket.id,
        candidate: data.candidate,
      });
    });

    socket.on(
      "meeting:media-state",
      (data: { roomCode: string; audio: boolean; video: boolean; screen: boolean }) => {
        const roomMap = meetingRooms.get(data.roomCode);
        const peer = roomMap?.get(socket.id);
        if (peer) {
          peer.audio = data.audio;
          peer.video = data.video;
          peer.screen = data.screen;
        }
        socket.to(`meeting:${data.roomCode}`).emit("meeting:peer-media", {
          socketId: socket.id,
          audio: data.audio,
          video: data.video,
          screen: data.screen,
        });
      }
    );

    socket.on("meeting:chat", (data: { roomCode: string; fullName: string; text: string }) => {
      io.to(`meeting:${data.roomCode}`).emit("meeting:chat-message", {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        userId,
        fullName: data.fullName,
        text: data.text,
        createdAt: new Date().toISOString(),
      });
    });

    const leaveAllMeetings = () => {
      for (const [roomCode, roomMap] of meetingRooms.entries()) {
        if (roomMap.has(socket.id)) {
          roomMap.delete(socket.id);
          socket.to(`meeting:${roomCode}`).emit("meeting:peer-left", {
            socketId: socket.id,
            userId,
          });
          if (roomMap.size === 0) {
            meetingRooms.delete(roomCode);
          }
        }
      }
    };

    socket.on("meeting:leave", (roomCode: string) => {
      socket.leave(`meeting:${roomCode}`);
      const roomMap = meetingRooms.get(roomCode);
      if (roomMap?.has(socket.id)) {
        roomMap.delete(socket.id);
        socket.to(`meeting:${roomCode}`).emit("meeting:peer-left", {
          socketId: socket.id,
          userId,
        });
        if (roomMap.size === 0) meetingRooms.delete(roomCode);
      }
    });

    socket.on("disconnect", () => {
      leaveAllMeetings();
    });
  });

  httpServer.listen(port, () => {
    console.log(`> OfficeFlow ready on ${useHttps ? "https" : "http"}://${hostname}:${port}`);
  });
});
