"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Mic,
  MicOff,
  Video,
  VideoOff,
  MonitorUp,
  PhoneOff,
  Users,
  MessageSquare,
  Send,
} from "lucide-react";
import { getSocket } from "@/lib/socket-client";
import { useAuth } from "@/components/layout/AuthContext";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { useToast } from "@/components/ui/Toast";

interface PeerInfo {
  socketId: string;
  userId: string;
  fullName: string;
  audio: boolean;
  video: boolean;
  screen: boolean;
}

const ICE_SERVERS: RTCIceServer[] = [
  { urls: "stun:stun.l.google.com:19302" },
  ...(process.env.NEXT_PUBLIC_TURN_URL
    ? [
        {
          urls: process.env.NEXT_PUBLIC_TURN_URL,
          username: process.env.NEXT_PUBLIC_TURN_USERNAME || undefined,
          credential: process.env.NEXT_PUBLIC_TURN_CREDENTIAL || undefined,
        },
      ]
    : []),
];

export function WebRtcRoom({
  roomCode,
  title,
  onLeave,
}: {
  roomCode: string;
  title: string;
  onLeave: () => void;
}) {
  const { user } = useAuth();
  const { toast } = useToast();

  const [audioOn, setAudioOn] = useState(true);
  const [videoOn, setVideoOn] = useState(true);
  const [screenOn, setScreenOn] = useState(false);
  const [peers, setPeers] = useState<PeerInfo[]>([]);
  const [remoteStreams, setRemoteStreams] = useState<Record<string, MediaStream>>({});
  const [chatMessages, setChatMessages] = useState<
    { id: string; fullName: string; text: string; createdAt: string }[]
  >([]);
  const [chatInput, setChatInput] = useState("");
  const [mediaNotice, setMediaNotice] = useState("");

  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const peerConnsRef = useRef<Map<string, RTCPeerConnection>>(new Map());

  useEffect(() => {
    if (!user) return;
    const socket = getSocket();
    let mounted = true;

    const createPeerConnection = (targetSocketId: string, initiator: boolean) => {
      const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
      peerConnsRef.current.set(targetSocketId, pc);

      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((track) => {
          pc.addTrack(track, localStreamRef.current!);
        });
      }

      pc.onicecandidate = (ev) => {
        if (ev.candidate) {
          socket.emit("webrtc:ice-candidate", {
            targetSocketId,
            candidate: ev.candidate,
          });
        }
      };

      pc.ontrack = (ev) => {
        const [stream] = ev.streams;
        if (stream) {
          setRemoteStreams((prev) => ({ ...prev, [targetSocketId]: stream }));
        }
      };

      if (initiator) {
        pc.createOffer()
          .then((offer) => pc.setLocalDescription(offer))
          .then(() => {
            socket.emit("webrtc:offer", {
              targetSocketId,
              sdp: pc.localDescription,
            });
          })
          .catch(() => {});
      }

      return pc;
    };

    const startCall = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: true,
        });
        if (!mounted) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        localStreamRef.current = stream;
        if (localVideoRef.current) {
          localVideoRef.current.srcObject = stream;
        }
      } catch {
        setMediaNotice(
          "Camera/microphone permission unavailable — joined in listen-only mode."
        );
        setAudioOn(false);
        setVideoOn(false);
      }

      socket.emit("meeting:join", {
        roomCode,
        fullName: user.fullName,
        audio: true,
        video: true,
      });
    };

    startCall();

    socket.on("meeting:peers", (existing: PeerInfo[]) => {
      setPeers(existing);
      existing.forEach((p) => createPeerConnection(p.socketId, true));
    });

    socket.on("meeting:peer-joined", (peer: PeerInfo) => {
      setPeers((prev) => [...prev.filter((x) => x.socketId !== peer.socketId), peer]);
    });

    socket.on(
      "webrtc:offer",
      async (data: { fromSocketId: string; sdp: RTCSessionDescriptionInit }) => {
        const pc =
          peerConnsRef.current.get(data.fromSocketId) ||
          createPeerConnection(data.fromSocketId, false);
        await pc.setRemoteDescription(new RTCSessionDescription(data.sdp));
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        socket.emit("webrtc:answer", {
          targetSocketId: data.fromSocketId,
          sdp: pc.localDescription,
        });
      }
    );

    socket.on(
      "webrtc:answer",
      async (data: { fromSocketId: string; sdp: RTCSessionDescriptionInit }) => {
        const pc = peerConnsRef.current.get(data.fromSocketId);
        if (pc) {
          await pc.setRemoteDescription(new RTCSessionDescription(data.sdp));
        }
      }
    );

    socket.on(
      "webrtc:ice-candidate",
      async (data: { fromSocketId: string; candidate: RTCIceCandidateInit }) => {
        const pc = peerConnsRef.current.get(data.fromSocketId);
        if (pc && data.candidate) {
          await pc.addIceCandidate(new RTCIceCandidate(data.candidate)).catch(() => {});
        }
      }
    );

    socket.on(
      "meeting:peer-media",
      (data: { socketId: string; audio: boolean; video: boolean; screen: boolean }) => {
        setPeers((prev) =>
          prev.map((p) => (p.socketId === data.socketId ? { ...p, ...data } : p))
        );
      }
    );

    socket.on("meeting:peer-left", ({ socketId }: { socketId: string }) => {
      setPeers((prev) => prev.filter((p) => p.socketId !== socketId));
      setRemoteStreams((prev) => {
        const next = { ...prev };
        delete next[socketId];
        return next;
      });
      peerConnsRef.current.get(socketId)?.close();
      peerConnsRef.current.delete(socketId);
    });

    socket.on(
      "meeting:chat-message",
      (msg: { id: string; fullName: string; text: string; createdAt: string }) => {
        setChatMessages((prev) => [...prev, msg]);
      }
    );

    return () => {
      mounted = false;
      socket.emit("meeting:leave", roomCode);
      socket.off("meeting:peers");
      socket.off("meeting:peer-joined");
      socket.off("webrtc:offer");
      socket.off("webrtc:answer");
      socket.off("webrtc:ice-candidate");
      socket.off("meeting:peer-media");
      socket.off("meeting:peer-left");
      socket.off("meeting:chat-message");

      localStreamRef.current?.getTracks().forEach((t) => t.stop());
      peerConnsRef.current.forEach((pc) => pc.close());
      peerConnsRef.current.clear();
    };
  }, [roomCode, user]);

  const toggleAudio = () => {
    const next = !audioOn;
    localStreamRef.current?.getAudioTracks().forEach((t) => (t.enabled = next));
    setAudioOn(next);
    getSocket().emit("meeting:media-state", {
      roomCode,
      audio: next,
      video: videoOn,
      screen: screenOn,
    });
  };

  const toggleVideo = () => {
    const next = !videoOn;
    localStreamRef.current?.getVideoTracks().forEach((t) => (t.enabled = next));
    setVideoOn(next);
    getSocket().emit("meeting:media-state", {
      roomCode,
      audio: audioOn,
      video: next,
      screen: screenOn,
    });
  };

  const toggleScreenShare = async () => {
    if (screenOn) {
      setScreenOn(false);
      getSocket().emit("meeting:media-state", {
        roomCode,
        audio: audioOn,
        video: videoOn,
        screen: false,
      });
      return;
    }
    try {
      const displayStream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
      });
      const screenTrack = displayStream.getVideoTracks()[0];
      peerConnsRef.current.forEach((pc) => {
        const sender = pc.getSenders().find((s) => s.track?.kind === "video");
        if (sender) sender.replaceTrack(screenTrack);
      });
      if (localVideoRef.current) localVideoRef.current.srcObject = displayStream;
      setScreenOn(true);
      getSocket().emit("meeting:media-state", {
        roomCode,
        audio: audioOn,
        video: videoOn,
        screen: true,
      });
      screenTrack.onended = () => {
        setScreenOn(false);
        if (localVideoRef.current && localStreamRef.current) {
          localVideoRef.current.srcObject = localStreamRef.current;
        }
      };
    } catch {
      toast({ title: "Screen share canceled", type: "info" });
    }
  };

  const sendMeetingChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim() || !user) return;
    getSocket().emit("meeting:chat", {
      roomCode,
      fullName: user.fullName,
      text: chatInput.trim(),
    });
    setChatInput("");
  };

  return (
    <div className="rounded-2xl border border-[var(--of-border)] bg-[#0F1320] text-white overflow-hidden">
      {/* Top Bar */}
      <div className="px-5 py-3.5 border-b border-white/10 flex items-center justify-between">
        <div>
          <div className="text-sm font-semibold">{title}</div>
          <div className="text-xs text-slate-400">Room: {roomCode} • WebRTC Live</div>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="success">
            <Users className="h-3 w-3 mr-1" />
            {peers.length + 1} in call
          </Badge>
        </div>
      </div>

      {mediaNotice && (
        <div className="px-5 py-2 bg-[#F4A340]/20 text-[#F4A340] text-xs">
          {mediaNotice}
        </div>
      )}

      {/* Video Grid + Meeting Chat */}
      <div className="grid grid-cols-1 lg:grid-cols-4">
        <div className="lg:col-span-3 p-4 grid grid-cols-1 sm:grid-cols-2 gap-4 min-h-[360px]">
          {/* Local Video */}
          <div className="relative rounded-2xl bg-slate-900 border border-white/10 overflow-hidden aspect-video flex items-center justify-center">
            <video
              ref={localVideoRef}
              autoPlay
              muted
              playsInline
              className="w-full h-full object-cover"
            />
            <div className="absolute bottom-2.5 left-2.5 rounded-lg bg-black/60 px-2.5 py-1 text-xs">
              {user?.fullName} (You) {screenOn && "• Sharing Screen"}
            </div>
          </div>

          {/* Remote Peers */}
          {peers.map((peer) => {
            const stream = remoteStreams[peer.socketId];
            return (
              <div
                key={peer.socketId}
                className="relative rounded-2xl bg-slate-900 border border-white/10 overflow-hidden aspect-video flex items-center justify-center"
              >
                {stream ? (
                  <video
                    autoPlay
                    playsInline
                    ref={(el) => {
                      if (el && el.srcObject !== stream) el.srcObject = stream;
                    }}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="text-xs text-slate-400">
                    Connecting to {peer.fullName}...
                  </div>
                )}
                <div className="absolute bottom-2.5 left-2.5 rounded-lg bg-black/60 px-2.5 py-1 text-xs">
                  {peer.fullName} {!peer.audio && "(Muted)"}
                </div>
              </div>
            );
          })}
        </div>

        {/* Meeting Chat */}
        <div className="border-t lg:border-t-0 lg:border-l border-white/10 flex flex-col h-96 lg:h-auto">
          <div className="px-4 py-3 border-b border-white/10 flex items-center gap-2 text-xs font-semibold">
            <MessageSquare className="h-4 w-4 text-[#6258E8]" />
            Meeting Chat
          </div>
          <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
            {chatMessages.map((m) => (
              <div key={m.id} className="rounded-xl bg-white/5 p-2.5 text-xs">
                <div className="font-semibold text-[#A59FF8]">{m.fullName}</div>
                <p className="mt-0.5 text-slate-200">{m.text}</p>
              </div>
            ))}
          </div>
          <form onSubmit={sendMeetingChat} className="p-2.5 border-t border-white/10 flex gap-2">
            <input
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Send a message..."
              className="flex-1 h-8 px-3 rounded-lg bg-white/10 text-xs text-white focus:outline-none"
            />
            <Button type="submit" size="sm">
              <Send className="h-3.5 w-3.5" />
            </Button>
          </form>
        </div>
      </div>

      {/* Controls */}
      <div className="px-5 py-3.5 border-t border-white/10 flex items-center justify-center gap-3">
        <Button
          variant={audioOn ? "outline" : "danger"}
          onClick={toggleAudio}
          className="bg-white/10 border-white/15 text-white hover:bg-white/20"
        >
          {audioOn ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}
          {audioOn ? "Mute" : "Unmute"}
        </Button>
        <Button
          variant={videoOn ? "outline" : "danger"}
          onClick={toggleVideo}
          className="bg-white/10 border-white/15 text-white hover:bg-white/20"
        >
          {videoOn ? <Video className="h-4 w-4" /> : <VideoOff className="h-4 w-4" />}
          {videoOn ? "Stop Video" : "Start Video"}
        </Button>
        <Button
          variant={screenOn ? "secondary" : "outline"}
          onClick={toggleScreenShare}
          className="bg-white/10 border-white/15 text-white hover:bg-white/20"
        >
          <MonitorUp className="h-4 w-4" />
          {screenOn ? "Sharing" : "Share Screen"}
        </Button>
        <Button variant="danger" onClick={onLeave}>
          <PhoneOff className="h-4 w-4" />
          Leave
        </Button>
      </div>
    </div>
  );
}

