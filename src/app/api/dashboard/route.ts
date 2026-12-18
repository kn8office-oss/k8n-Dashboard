import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { getOrSetCache } from "@/lib/cache";

export async function GET(req: NextRequest) {
  const { user, error } = await requireAuth();
  if (error || !user) return error!;

  const rangeDays = parseInt(req.nextUrl.searchParams.get("days") || "30", 10);
  const companyId = user.companyId;

  const payload = await getOrSetCache(
    `${companyId}:dashboard:${rangeDays}:${user.id}`,
    15_000,
    async () => {
      const since = new Date(Date.now() - rangeDays * 86400000);
      const now = new Date();

  const [
    totalEmployees,
    onlineEmployees,
    projects,
    tasks,
    upcomingMeetings,
    announcements,
    recentActivity,
    departments,
  ] = await Promise.all([
    prisma.user.count({
      where: { companyId, deletedAt: null, accountStatus: "ACTIVE" },
    }),
    prisma.user.count({
      where: {
        companyId,
        deletedAt: null,
        accountStatus: "ACTIVE",
        availability: { in: ["ONLINE", "BUSY", "IN_MEETING"] },
      },
    }),
    prisma.project.findMany({
      where: { companyId, deletedAt: null },
      include: {
        manager: { select: { id: true, fullName: true } },
        _count: { select: { tasks: true, members: true } },
      },
      orderBy: { updatedAt: "desc" },
    }),
    prisma.task.findMany({
      where: {
        companyId,
        deletedAt: null,
        createdAt: { gte: since },
      },
      include: {
        assignees: {
          include: { user: { select: { id: true, fullName: true } } },
        },
        project: { select: { id: true, name: true, color: true } },
      },
    }),
    prisma.meeting.findMany({
      where: {
        companyId,
        startTime: { gte: new Date(now.getTime() - 3600000) },
        status: { in: ["SCHEDULED", "LIVE"] },
      },
      include: {
        organizer: { select: { id: true, fullName: true } },
        _count: { select: { participants: true } },
      },
      orderBy: { startTime: "asc" },
      take: 5,
    }),
    prisma.announcement.findMany({
      where: { companyId },
      include: { author: { select: { id: true, fullName: true, designation: true } } },
      orderBy: { createdAt: "desc" },
      take: 4,
    }),
    prisma.activityLog.findMany({
      where: { companyId },
      include: { user: { select: { id: true, fullName: true } } },
      orderBy: { createdAt: "desc" },
      take: 10,
    }),
    prisma.department.findMany({
      where: { companyId },
      include: {
        users: {
          where: { deletedAt: null },
          select: {
            id: true,
            taskAssignments: {
              include: { task: { select: { status: true } } },
            },
          },
        },
      },
    }),
  ]);

  const activeProjects = projects.filter((p) => p.status === "ACTIVE").length;
  const completedTasks = tasks.filter((t) => t.status === "COMPLETED").length;
  const pendingTasks = tasks.filter(
    (t) => t.status !== "COMPLETED"
  ).length;
  const overdueTasks = tasks.filter(
    (t) => t.status !== "COMPLETED" && t.dueDate && new Date(t.dueDate) < now
  ).length;

  const myTasks = tasks.filter((t) =>
    t.assignees.some((a) => a.userId === user.id)
  );

  // Department performance & workload calculated from DB
  const departmentPerformance = departments.map((dept) => {
    let total = 0;
    let done = 0;
    for (const u of dept.users) {
      for (const ta of u.taskAssignments) {
        total += 1;
        if (ta.task.status === "COMPLETED") done += 1;
      }
    }
    return {
      name: dept.name,
      color: dept.color,
      members: dept.users.length,
      totalTasks: total,
      completedTasks: done,
      rate: total > 0 ? Math.round((done / total) * 100) : 0,
    };
  });

  // Task status distribution for charts
  const statusCounts = [
    { name: "To Do", value: tasks.filter((t) => t.status === "TODO").length, color: "#7A8498" },
    { name: "In Progress", value: tasks.filter((t) => t.status === "IN_PROGRESS").length, color: "#4F7DF3" },
    { name: "In Review", value: tasks.filter((t) => t.status === "IN_REVIEW").length, color: "#6258E8" },
    { name: "Completed", value: completedTasks, color: "#16A37A" },
    { name: "Blocked", value: tasks.filter((t) => t.status === "BLOCKED").length, color: "#E85D75" },
  ];

  // Team workload
  const workloadMap = new Map<string, { name: string; active: number; completed: number }>();
  for (const t of tasks) {
    for (const a of t.assignees) {
      const entry = workloadMap.get(a.userId) ?? {
        name: a.user.fullName.split(" ")[0],
        active: 0,
        completed: 0,
      };
      if (t.status === "COMPLETED") entry.completed += 1;
      else entry.active += 1;
      workloadMap.set(a.userId, entry);
    }
  }

  return {
    roleView: user.role,
    kpis: {
      totalEmployees,
      onlineEmployees,
      activeProjects,
      completedTasks,
      pendingTasks,
      overdueTasks,
      myPendingTasks: myTasks.filter((t) => t.status !== "COMPLETED").length,
      myCompletedTasks: myTasks.filter((t) => t.status === "COMPLETED").length,
    },
    projects: projects.slice(0, 6),
    upcomingMeetings,
    announcements,
    recentActivity,
    departmentPerformance,
    statusCounts,
    teamWorkload: Array.from(workloadMap.values()),
  };
    }
  );

  return NextResponse.json(payload);
}

