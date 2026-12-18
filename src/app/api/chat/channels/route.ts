import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";

const channelSchema = z.object({
  name: z.string().min(2).max(40),
  description: z.string().optional(),
  type: z.enum(["PUBLIC", "PRIVATE", "DEPARTMENT", "PROJECT"]).default("PUBLIC"),
  departmentId: z.string().optional().nullable(),
  projectId: z.string().optional().nullable(),
});

export async function GET() {
  const { user, error } = await requireAuth();
  if (error || !user) return error!;

  const channels = await prisma.channel.findMany({
    where: {
      companyId: user.companyId,
      OR: [
        { type: { in: ["PUBLIC", "DEPARTMENT", "PROJECT"] } },
        { members: { some: { userId: user.id } } },
      ],
    },
    include: {
      department: { select: { id: true, name: true, color: true } },
      project: { select: { id: true, name: true } },
      _count: { select: { members: true, messages: true } },
    },
    orderBy: { name: "asc" },
  });

  return NextResponse.json({ channels });
}

export async function POST(req: NextRequest) {
  const { user, error } = await requireAuth();
  if (error || !user) return error!;

  const body = await req.json();
  const parsed = channelSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid channel data" },
      { status: 400 }
    );
  }

  const slugName = parsed.data.name
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-|-$/g, "");

  const existing = await prisma.channel.findFirst({
    where: { companyId: user.companyId, name: slugName },
  });
  if (existing) {
    return NextResponse.json(
      { error: `Channel #${slugName} already exists.` },
      { status: 409 }
    );
  }

  const channel = await prisma.channel.create({
    data: {
      companyId: user.companyId,
      name: slugName,
      description: parsed.data.description,
      type: parsed.data.type,
      departmentId: parsed.data.departmentId || null,
      projectId: parsed.data.projectId || null,
      members: {
        create: { userId: user.id, role: "ADMIN" },
      },
    },
    include: {
      _count: { select: { members: true, messages: true } },
    },
  });

  return NextResponse.json({ channel }, { status: 201 });
}

