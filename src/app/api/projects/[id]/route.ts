import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { logActivity } from "@/lib/audit";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { user, error } = await requireAuth();
  if (error || !user) return error!;

  const { id } = await context.params;
  const project = await prisma.project.findFirst({
    where: { id, companyId: user.companyId, deletedAt: null },
    include: {
      manager: { select: { id: true, fullName: true, designation: true } },
      members: {
        include: {
          user: { select: { id: true, fullName: true, designation: true, availability: true } },
        },
      },
      milestones: { orderBy: { dueDate: "asc" } },
      tasks: {
        where: { deletedAt: null },
        include: {
          assignees: { include: { user: { select: { id: true, fullName: true } } } },
        },
        orderBy: { createdAt: "desc" },
      },
      files: { where: { deletedAt: null }, include: { uploader: { select: { fullName: true } } } },
      documents: { where: { deletedAt: null }, include: { author: { select: { fullName: true } } } },
      channels: {
        include: {
          messages: {
            include: { sender: { select: { id: true, fullName: true } } },
            orderBy: { createdAt: "desc" },
            take: 25,
          },
        },
      },
    },
  });

  if (!project) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }

  return NextResponse.json({ project });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { user, error } = await requireAuth();
  if (error || !user) return error!;

  const { id } = await context.params;
  const project = await prisma.project.findFirst({
    where: { id, companyId: user.companyId, deletedAt: null },
  });
  if (!project) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }

  const body = await req.json();

  if (body.addMilestone && typeof body.addMilestone.title === "string") {
    const milestone = await prisma.milestone.create({
      data: {
        projectId: project.id,
        title: body.addMilestone.title.trim(),
        dueDate: body.addMilestone.dueDate ? new Date(body.addMilestone.dueDate) : null,
      },
    });
    return NextResponse.json({ milestone });
  }

  if (body.toggleMilestoneId) {
    const ms = await prisma.milestone.findFirst({
      where: { id: body.toggleMilestoneId, projectId: project.id },
    });
    if (ms) {
      const updated = await prisma.milestone.update({
        where: { id: ms.id },
        data: { completed: !ms.completed },
      });
      return NextResponse.json({ milestone: updated });
    }
  }

  const data: Record<string, unknown> = {};
  if (typeof body.status === "string") data.status = body.status;
  if (typeof body.priority === "string") data.priority = body.priority;
  if (typeof body.name === "string") data.name = body.name.trim();
  if ("description" in body) data.description = body.description;

  const updated = await prisma.project.update({
    where: { id: project.id },
    data,
  });

  await logActivity({
    companyId: user.companyId,
    userId: user.id,
    action: "PROJECT_UPDATED",
    entityType: "Project",
    entityId: project.id,
    summary: `${user.fullName} updated project "${updated.name}"`,
  });

  return NextResponse.json({ project: updated });
}

