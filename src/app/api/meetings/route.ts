import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { createNotification, logActivity } from "@/lib/audit";

const createMeetingSchema = z.object({
  title: z.string().min(2).max(120),
  description: z.string().optional(),
  type: z.enum(["VIDEO", "AUDIO", "INSTANT"]).default("VIDEO"),
  startTime: z.string().optional(),
  endTime: z.string().optional(),
  participantIds: z.array(z.string()).default([]),
});

export async function GET() {
  const { user, error } = await requireAuth();
  if (error || !user) return error!;

  const meetings = await prisma.meeting.findMany({
    where: { companyId: user.companyId },
    include: {
      organizer: { select: { id: true, fullName: true, designation: true } },
      participants: {
        include: {
          user: { select: { id: true, fullName: true, availability: true } },
        },
      },
    },
    orderBy: { startTime: "asc" },
  });

  return NextResponse.json({ meetings });
}

export async function POST(req: NextRequest) {
  const { user, error } = await requireAuth();
  if (error || !user) return error!;

  const body = await req.json();
  const parsed = createMeetingSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid meeting data" },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const now = new Date();
  const startTime = d.startTime ? new Date(d.startTime) : now;
  const endTime = d.endTime
    ? new Date(d.endTime)
    : new Date(startTime.getTime() + 45 * 60000);
  const roomCode = `of-${Math.random().toString(36).slice(2, 6)}-${Math.random()
    .toString(36)
    .slice(2, 6)}`;

  const uniqueParticipants = Array.from(new Set([user.id, ...d.participantIds]));

  const meeting = await prisma.meeting.create({
    data: {
      companyId: user.companyId,
      organizerId: user.id,
      title: d.title.trim(),
      description: d.description || null,
      roomCode,
      type: d.type,
      status: d.type === "INSTANT" ? "LIVE" : "SCHEDULED",
      startTime,
      endTime,
      participants: {
        create: uniqueParticipants.map((uid) => ({
          userId: uid,
          status: uid === user.id ? "ACCEPTED" : "INVITED",
        })),
      },
    },
    include: {
      organizer: { select: { id: true, fullName: true } },
      participants: { include: { user: { select: { id: true, fullName: true } } } },
    },
  });

  for (const pid of uniqueParticipants) {
    if (pid !== user.id) {
      await createNotification({
        companyId: user.companyId,
        userId: pid,
        type: "MEETING",
        title: "Meeting invitation",
        body: `${user.fullName} invited you to "${meeting.title}"`,
        link: "/meetings",
      });
    }
  }

  await logActivity({
    companyId: user.companyId,
    userId: user.id,
    action: "MEETING_CREATED",
    entityType: "Meeting",
    entityId: meeting.id,
    summary: `${user.fullName} scheduled "${meeting.title}"`,
  });

  return NextResponse.json({ meeting }, { status: 201 });
}

