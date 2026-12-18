import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";

export async function GET() {
  const { user, error } = await requireAuth();
  if (error || !user) return error!;

  const conversations = await prisma.conversation.findMany({
    where: {
      companyId: user.companyId,
      members: { some: { userId: user.id } },
    },
    include: {
      members: {
        include: {
          user: {
            select: {
              id: true,
              fullName: true,
              designation: true,
              availability: true,
            },
          },
        },
      },
      messages: {
        where: { deletedAt: null },
        orderBy: { createdAt: "desc" },
        take: 1,
        include: { sender: { select: { fullName: true } } },
      },
    },
    orderBy: { updatedAt: "desc" },
  });

  return NextResponse.json({ conversations });
}

export async function POST(req: NextRequest) {
  const { user, error } = await requireAuth();
  if (error || !user) return error!;

  const body = await req.json();
  const memberIds: string[] = Array.isArray(body.memberIds) ? body.memberIds : [];
  const type = body.type === "GROUP" || memberIds.length > 1 ? "GROUP" : "DIRECT";
  const allMemberIds = Array.from(new Set([user.id, ...memberIds]));

  if (allMemberIds.length < 2) {
    return NextResponse.json(
      { error: "Select at least one team member." },
      { status: 400 }
    );
  }

  // Reuse existing 1:1 conversation if found
  if (type === "DIRECT" && allMemberIds.length === 2) {
    const existing = await prisma.conversation.findFirst({
      where: {
        companyId: user.companyId,
        type: "DIRECT",
        AND: allMemberIds.map((uid) => ({
          members: { some: { userId: uid } },
        })),
      },
      include: {
        members: {
          include: {
            user: {
              select: { id: true, fullName: true, designation: true, availability: true },
            },
          },
        },
      },
    });
    if (existing) {
      return NextResponse.json({ conversation: existing });
    }
  }

  const conversation = await prisma.conversation.create({
    data: {
      companyId: user.companyId,
      type,
      name: type === "GROUP" ? (body.name?.trim() || "New Group") : null,
      description: body.description || null,
      members: {
        create: allMemberIds.map((uid) => ({
          userId: uid,
          role: uid === user.id ? "ADMIN" : "MEMBER",
        })),
      },
    },
    include: {
      members: {
        include: {
          user: {
            select: { id: true, fullName: true, designation: true, availability: true },
          },
        },
      },
      messages: {
        take: 0,
      },
    },
  });

  const io = (globalThis as unknown as {
    __officeflowIo?: { to: (r: string) => { emit: (e: string, p: unknown) => void } };
  }).__officeflowIo;
  if (io) {
    for (const uid of allMemberIds) {
      io.to(`user:${uid}`).emit("conversation:new", conversation);
    }
  }

  return NextResponse.json({ conversation }, { status: 201 });
}

