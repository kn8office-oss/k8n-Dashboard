import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { hasPermission } from "@/lib/rbac";
import { createNotification, logActivity } from "@/lib/audit";
import { invalidateCompanyCache } from "@/lib/cache";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { user, error } = await requireAuth();
  if (error || !user) return error!;

  const { id } = await context.params;
  const existing = await prisma.task.findFirst({
    where: { id, companyId: user.companyId, deletedAt: null },
    include: { assignees: true },
  });
  if (!existing) {
    return NextResponse.json({ error: "Task not found" }, { status: 404 });
  }

  const body = await req.json();

  // Add comment action
  if (body.addComment && typeof body.addComment === "string") {
    const comment = await prisma.taskComment.create({
      data: {
        taskId: existing.id,
        authorId: user.id,
        content: body.addComment.trim(),
      },
      include: { author: { select: { id: true, fullName: true } } },
    });
    return NextResponse.json({ comment });
  }

  // Add subtask action
  if (body.addSubtask && typeof body.addSubtask === "string") {
    const subtask = await prisma.subtask.create({
      data: { taskId: existing.id, title: body.addSubtask.trim() },
    });
    return NextResponse.json({ subtask });
  }

  // Toggle subtask action
  if (body.toggleSubtaskId) {
    const sub = await prisma.subtask.findFirst({
      where: { id: body.toggleSubtaskId, taskId: existing.id },
    });
    if (sub) {
      const updatedSub = await prisma.subtask.update({
        where: { id: sub.id },
        data: { completed: !sub.completed },
      });
      return NextResponse.json({ subtask: updatedSub });
    }
  }

  const data: Record<string, unknown> = {};
  if (typeof body.title === "string") data.title = body.title.trim();
  if ("description" in body) data.description = body.description;
  if (typeof body.status === "string") {
    data.status = body.status;
    data.completedAt = body.status === "COMPLETED" ? new Date() : null;
  }
  if (typeof body.priority === "string") data.priority = body.priority;
  if ("projectId" in body) data.projectId = body.projectId || null;
  if ("dueDate" in body) data.dueDate = body.dueDate ? new Date(body.dueDate) : null;
  if (Array.isArray(body.labels)) data.labels = JSON.stringify(body.labels);

  if (Array.isArray(body.assigneeIds)) {
    const rawIds: string[] = body.assigneeIds.filter(
      (x: unknown): x is string => typeof x === "string"
    );
    const requestedIds: string[] = Array.from(new Set(rawIds));
    const assigningOthers = requestedIds.some((uid) => uid !== user.id);
    if (assigningOthers && !hasPermission(user.role, "tasks:assign")) {
      return NextResponse.json(
        { error: "Forbidden: your role cannot assign tasks to other employees." },
        { status: 403 }
      );
    }

    const validUsers =
      requestedIds.length > 0
        ? await prisma.user.findMany({
            where: {
              id: { in: requestedIds },
              companyId: user.companyId,
              deletedAt: null,
            },
            select: { id: true },
          })
        : [];
    const validIds = validUsers.map((u) => u.id);
    const previousIds = new Set(existing.assignees.map((a) => a.userId));

    await prisma.taskAssignee.deleteMany({ where: { taskId: existing.id } });
    if (validIds.length > 0) {
      await prisma.taskAssignee.createMany({
        data: validIds.map((uid) => ({
          taskId: existing.id,
          userId: uid,
        })),
      });
      for (const uid of validIds) {
        if (!previousIds.has(uid) && uid !== user.id) {
          await createNotification({
            companyId: user.companyId,
            userId: uid,
            type: "TASK_ASSIGNED",
            title: "Task assigned to you",
            body: `${user.fullName} assigned you "${existing.title}"`,
            link: "/tasks",
          });
        }
      }
    }
  }

  const updated = await prisma.task.update({
    where: { id: existing.id },
    data,
    include: {
      project: { select: { id: true, name: true, color: true } },
      creator: { select: { id: true, fullName: true } },
      assignees: { include: { user: { select: { id: true, fullName: true } } } },
      subtasks: true,
      comments: {
        include: { author: { select: { id: true, fullName: true } } },
        orderBy: { createdAt: "asc" },
      },
    },
  });

  if (body.status === "COMPLETED" && existing.creatorId !== user.id) {
    await createNotification({
      companyId: user.companyId,
      userId: existing.creatorId,
      type: "TASK_COMPLETED",
      title: "Task completed",
      body: `${user.fullName} completed "${updated.title}"`,
      link: "/tasks",
    });
  }

  await logActivity({
    companyId: user.companyId,
    userId: user.id,
    action: "TASK_UPDATED",
    entityType: "Task",
    entityId: updated.id,
    summary: `${user.fullName} updated task "${updated.title}" (${updated.status})`,
  });

  invalidateCompanyCache(user.companyId, ["tasks:", "dashboard:", "projects:"]);

  return NextResponse.json({ task: updated });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { user, error } = await requireAuth();
  if (error || !user) return error!;

  const { id } = await context.params;
  const existing = await prisma.task.findFirst({
    where: { id, companyId: user.companyId, deletedAt: null },
  });
  if (!existing) {
    return NextResponse.json({ error: "Task not found" }, { status: 404 });
  }
  if (
    existing.creatorId !== user.id &&
    !hasPermission(user.role, "tasks:manage_all")
  ) {
    return NextResponse.json(
      { error: "Forbidden: only the task creator or a manager can delete this task." },
      { status: 403 }
    );
  }

  await prisma.task.update({
    where: { id: existing.id },
    data: { deletedAt: new Date() },
  });

  invalidateCompanyCache(user.companyId, ["tasks:", "dashboard:", "projects:"]);

  return NextResponse.json({ ok: true });
}

