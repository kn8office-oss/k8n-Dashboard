import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { hasPermission } from "@/lib/rbac";
import { createNotification, logActivity } from "@/lib/audit";
import { getOrSetCache, invalidateCompanyCache } from "@/lib/cache";

const createTaskSchema = z.object({
  title: z.string().min(2).max(200),
  description: z.string().optional().nullable(),
  projectId: z.string().optional().nullable(),
  status: z
    .enum(["TODO", "IN_PROGRESS", "IN_REVIEW", "COMPLETED", "BLOCKED"])
    .default("TODO"),
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]).default("MEDIUM"),
  startDate: z.string().optional().nullable(),
  dueDate: z.string().optional().nullable(),
  assigneeIds: z.array(z.string()).default([]),
  labels: z.array(z.string()).default([]),
  sourceMessageId: z.string().optional().nullable(),
});

export async function GET(req: NextRequest) {
  const { user, error } = await requireAuth();
  if (error || !user) return error!;

  const scope = req.nextUrl.searchParams.get("scope"); // "mine" | "assigned_by_me" | "all"
  const projectId = req.nextUrl.searchParams.get("projectId") || undefined;
  const status = req.nextUrl.searchParams.get("status") || undefined;

  const tasks = await getOrSetCache(
    `${user.companyId}:tasks:${scope || "all"}:${projectId || "all"}:${status || "all"}:${user.id}`,
    15_000,
    () =>
      prisma.task.findMany({
        where: {
          companyId: user.companyId,
          deletedAt: null,
          ...(projectId ? { projectId } : {}),
          ...(status ? { status } : {}),
          ...(scope === "mine"
            ? { assignees: { some: { userId: user.id } } }
            : scope === "assigned_by_me"
            ? { creatorId: user.id }
            : {}),
        },
        include: {
          project: { select: { id: true, name: true, color: true } },
          creator: { select: { id: true, fullName: true } },
          sourceMessage: {
            select: {
              id: true,
              content: true,
              sender: { select: { fullName: true } },
              channel: { select: { id: true, name: true } },
              conversationId: true,
            },
          },
          assignees: {
            include: {
              user: {
                select: { id: true, fullName: true, designation: true, availability: true },
              },
            },
          },
          subtasks: true,
          comments: {
            include: { author: { select: { id: true, fullName: true } } },
            orderBy: { createdAt: "asc" },
          },
          _count: { select: { comments: true, subtasks: true } },
        },
        orderBy: [{ position: "asc" }, { createdAt: "desc" }],
      })
  );

  return NextResponse.json({ tasks });
}

export async function POST(req: NextRequest) {
  const { user, error } = await requireAuth();
  if (error || !user) return error!;

  try {
    const body = await req.json();
    const parsed = createTaskSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid task payload" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const uniqueAssignees = Array.from(new Set(d.assigneeIds));
    const assigningOthers = uniqueAssignees.some((uid) => uid !== user.id);
    if (assigningOthers && !hasPermission(user.role, "tasks:assign")) {
      return NextResponse.json(
        { error: "Forbidden: your role cannot assign tasks to other employees." },
        { status: 403 }
      );
    }

    // Verify all assignees belong to the same company
    const validAssignees =
      uniqueAssignees.length > 0
        ? await prisma.user.findMany({
            where: {
              id: { in: uniqueAssignees },
              companyId: user.companyId,
              deletedAt: null,
            },
            select: { id: true },
          })
        : [];
    const validAssigneeIds = validAssignees.map((u) => u.id);

    const task = await prisma.task.create({
      data: {
        companyId: user.companyId,
        creatorId: user.id,
        projectId: d.projectId || null,
        sourceMessageId: d.sourceMessageId || null,
        title: d.title.trim(),
        description: d.description || null,
        status: d.status,
        priority: d.priority,
        labels: JSON.stringify(d.labels),
        startDate: d.startDate ? new Date(d.startDate) : null,
        dueDate: d.dueDate ? new Date(d.dueDate) : null,
        completedAt: d.status === "COMPLETED" ? new Date() : null,
        assignees: {
          create: validAssigneeIds.map((uid) => ({ userId: uid })),
        },
      },
      include: {
        project: { select: { id: true, name: true, color: true } },
        creator: { select: { id: true, fullName: true } },
        sourceMessage: {
          select: { id: true, content: true, sender: { select: { fullName: true } } },
        },
        assignees: {
          include: { user: { select: { id: true, fullName: true } } },
        },
        subtasks: true,
        comments: true,
      },
    });

    // Notify assignees
    for (const assigneeId of d.assigneeIds) {
      if (assigneeId !== user.id) {
        await createNotification({
          companyId: user.companyId,
          userId: assigneeId,
          type: "TASK_ASSIGNED",
          title: "New task assigned",
          body: `${user.fullName} assigned you "${task.title}"`,
          link: "/tasks",
        });
      }
    }

    await logActivity({
      companyId: user.companyId,
      userId: user.id,
      action: d.sourceMessageId ? "TASK_CONVERTED_FROM_MESSAGE" : "TASK_CREATED",
      entityType: "Task",
      entityId: task.id,
      summary: `${user.fullName} created task "${task.title}"`,
    });

    invalidateCompanyCache(user.companyId, ["tasks:", "dashboard:", "projects:"]);

    return NextResponse.json({ task }, { status: 201 });
  } catch (err) {
    console.error("Create task error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

