import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth, requirePermission } from "@/lib/auth";
import { logActivity } from "@/lib/audit";

const createProjectSchema = z.object({
  name: z.string().min(2).max(120),
  description: z.string().optional().nullable(),
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]).default("MEDIUM"),
  status: z
    .enum(["PLANNING", "ACTIVE", "ON_HOLD", "COMPLETED", "ARCHIVED"])
    .default("ACTIVE"),
  color: z.string().default("#6258E8"),
  startDate: z.string().optional().nullable(),
  deadline: z.string().optional().nullable(),
  memberIds: z.array(z.string()).default([]),
});

export async function GET() {
  const { user, error } = await requireAuth();
  if (error || !user) return error!;

  const projects = await prisma.project.findMany({
    where: { companyId: user.companyId, deletedAt: null },
    include: {
      manager: { select: { id: true, fullName: true, designation: true } },
      members: {
        include: {
          user: { select: { id: true, fullName: true, designation: true, availability: true } },
        },
      },
      tasks: {
        where: { deletedAt: null },
        select: { id: true, status: true },
      },
      milestones: true,
    },
    orderBy: { updatedAt: "desc" },
  });

  return NextResponse.json({
    projects: projects.map((p) => {
      const total = p.tasks.length;
      const done = p.tasks.filter((t) => t.status === "COMPLETED").length;
      const computedProgress = total > 0 ? Math.round((done / total) * 100) : p.progress;
      return {
        ...p,
        progress: computedProgress,
        taskStats: { total, done },
      };
    }),
  });
}

export async function POST(req: NextRequest) {
  const { user, error } = await requirePermission("projects:create");
  if (error || !user) return error!;

  const body = await req.json();
  const parsed = createProjectSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid project data" },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const uniqueMembers = Array.from(new Set([user.id, ...d.memberIds]));

  const project = await prisma.project.create({
    data: {
      companyId: user.companyId,
      managerId: user.id,
      name: d.name.trim(),
      description: d.description || null,
      priority: d.priority,
      status: d.status,
      color: d.color,
      startDate: d.startDate ? new Date(d.startDate) : new Date(),
      deadline: d.deadline ? new Date(d.deadline) : null,
      members: {
        create: uniqueMembers.map((uid) => ({
          userId: uid,
          role: uid === user.id ? "LEAD" : "MEMBER",
        })),
      },
    },
    include: {
      manager: { select: { id: true, fullName: true } },
      members: { include: { user: { select: { id: true, fullName: true } } } },
    },
  });

  await logActivity({
    companyId: user.companyId,
    userId: user.id,
    action: "PROJECT_CREATED",
    entityType: "Project",
    entityId: project.id,
    summary: `${user.fullName} created project "${project.name}"`,
  });

  return NextResponse.json({ project }, { status: 201 });
}

