import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { createNotification } from "@/lib/audit";

function emitRoom(room: string, event: string, payload: unknown) {
  const io = (globalThis as unknown as {
    __officeflowIo?: { to: (r: string) => { emit: (e: string, p: unknown) => void } };
  }).__officeflowIo;
  if (io) {
    io.to(room).emit(event, payload);
  }
}

async function verifyRoomAccess(
  userId: string,
  companyId: string,
  conversationId: string | null,
  channelId: string | null
) {
  if (conversationId) {
    const member = await prisma.conversationMember.findFirst({
      where: {
        conversationId,
        userId,
        conversation: { companyId },
      },
    });
    return Boolean(member);
  }
  if (channelId) {
    const ch = await prisma.channel.findFirst({
      where: {
        id: channelId,
        companyId,
        OR: [
          { type: { in: ["PUBLIC", "DEPARTMENT", "PROJECT"] } },
          { members: { some: { userId } } },
        ],
      },
    });
    return Boolean(ch);
  }
  return false;
}

export async function GET(req: NextRequest) {
  const { user, error } = await requireAuth();
  if (error || !user) return error!;

  const conversationId = req.nextUrl.searchParams.get("conversationId");
  const channelId = req.nextUrl.searchParams.get("channelId");
  const q = req.nextUrl.searchParams.get("q")?.trim();

  if (!conversationId && !channelId) {
    return NextResponse.json(
      { error: "conversationId or channelId required" },
      { status: 400 }
    );
  }

  const allowed = await verifyRoomAccess(
    user.id,
    user.companyId,
    conversationId,
    channelId
  );
  if (!allowed) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const messages = await prisma.message.findMany({
    where: {
      companyId: user.companyId,
      deletedAt: null,
      ...(conversationId ? { conversationId } : {}),
      ...(channelId ? { channelId } : {}),
      ...(q ? { content: { contains: q } } : {}),
    },
    include: {
      sender: {
        select: { id: true, fullName: true, designation: true, availability: true },
      },
      parent: {
        select: { id: true, content: true, sender: { select: { fullName: true } } },
      },
      reactions: {
        include: { user: { select: { id: true, fullName: true } } },
      },
      convertedTasks: {
        where: { deletedAt: null },
        select: { id: true, title: true, status: true },
      },
    },
    orderBy: { createdAt: "asc" },
    take: 100,
  });

  return NextResponse.json({ messages });
}

export async function POST(req: NextRequest) {
  const { user, error } = await requireAuth();
  if (error || !user) return error!;

  const body = await req.json();
  const content = typeof body.content === "string" ? body.content.trim() : "";
  const conversationId = body.conversationId || null;
  const channelId = body.channelId || null;

  if (!content || (!conversationId && !channelId)) {
    return NextResponse.json({ error: "Message content and target required" }, { status: 400 });
  }

  const allowed = await verifyRoomAccess(
    user.id,
    user.companyId,
    conversationId,
    channelId
  );
  if (!allowed) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const message = await prisma.message.create({
    data: {
      companyId: user.companyId,
      conversationId,
      channelId,
      senderId: user.id,
      parentId: body.parentId || null,
      content,
      type: body.type || "TEXT",
      attachmentUrl: body.attachmentUrl || null,
      attachmentName: body.attachmentName || null,
    },
    include: {
      sender: {
        select: { id: true, fullName: true, designation: true, availability: true },
      },
      parent: {
        select: { id: true, content: true, sender: { select: { fullName: true } } },
      },
      reactions: true,
      convertedTasks: true,
    },
  });

  if (conversationId) {
    await prisma.conversation.update({
      where: { id: conversationId },
      data: { updatedAt: new Date() },
    });
    emitRoom(`conversation:${conversationId}`, "message:new", message);

    const members = await prisma.conversationMember.findMany({
      where: { conversationId, userId: { not: user.id } },
    });
    for (const m of members) {
      await createNotification({
        companyId: user.companyId,
        userId: m.userId,
        type: "MESSAGE",
        title: `Message from ${user.fullName}`,
        body: content.slice(0, 80),
        link: "/chats",
      });
    }
  } else if (channelId) {
    emitRoom(`channel:${channelId}`, "message:new", message);
  }

  return NextResponse.json({ message }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const { user, error } = await requireAuth();
  if (error || !user) return error!;

  const body = await req.json();
  const messageId = body.messageId as string;
  if (!messageId) {
    return NextResponse.json({ error: "messageId required" }, { status: 400 });
  }

  const existing = await prisma.message.findFirst({
    where: { id: messageId, companyId: user.companyId, deletedAt: null },
  });
  if (!existing) {
    return NextResponse.json({ error: "Message not found" }, { status: 404 });
  }

  const room = existing.conversationId
    ? `conversation:${existing.conversationId}`
    : `channel:${existing.channelId}`;

  // Toggle reaction
  if (typeof body.emoji === "string") {
    const existingReaction = await prisma.messageReaction.findFirst({
      where: { messageId: existing.id, userId: user.id, emoji: body.emoji },
    });
    if (existingReaction) {
      await prisma.messageReaction.delete({ where: { id: existingReaction.id } });
    } else {
      await prisma.messageReaction.create({
        data: { messageId: existing.id, userId: user.id, emoji: body.emoji },
      });
    }
    const reactions = await prisma.messageReaction.findMany({
      where: { messageId: existing.id },
      include: { user: { select: { id: true, fullName: true } } },
    });
    emitRoom(room, "message:reaction", { messageId: existing.id, reactions });
    return NextResponse.json({ reactions });
  }

  // Toggle pin
  if (typeof body.isPinned === "boolean") {
    const updated = await prisma.message.update({
      where: { id: existing.id },
      data: { isPinned: body.isPinned },
    });
    emitRoom(room, "message:updated", updated);
    return NextResponse.json({ message: updated });
  }

  // Edit content (only sender)
  if (typeof body.content === "string") {
    if (existing.senderId !== user.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const updated = await prisma.message.update({
      where: { id: existing.id },
      data: { content: body.content.trim(), isEdited: true },
    });
    emitRoom(room, "message:updated", updated);
    return NextResponse.json({ message: updated });
  }

  return NextResponse.json({ error: "No valid action" }, { status: 400 });
}

export async function DELETE(req: NextRequest) {
  const { user, error } = await requireAuth();
  if (error || !user) return error!;

  const messageId = req.nextUrl.searchParams.get("id");
  if (!messageId) {
    return NextResponse.json({ error: "id required" }, { status: 400 });
  }

  const existing = await prisma.message.findFirst({
    where: { id: messageId, companyId: user.companyId, deletedAt: null },
  });
  if (!existing) {
    return NextResponse.json({ error: "Message not found" }, { status: 404 });
  }
  if (existing.senderId !== user.id && user.role !== "COMPANY_ADMIN" && user.role !== "SUPER_ADMIN") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  await prisma.message.update({
    where: { id: existing.id },
    data: { deletedAt: new Date() },
  });

  const room = existing.conversationId
    ? `conversation:${existing.conversationId}`
    : `channel:${existing.channelId}`;
  emitRoom(room, "message:deleted", { messageId: existing.id });

  return NextResponse.json({ ok: true });
}

