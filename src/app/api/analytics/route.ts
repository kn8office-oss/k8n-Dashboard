import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const { user, error } = await requirePermission("analytics:read");
  if (error || !user) return error!;

  const format = req.nextUrl.searchParams.get("format");
  const companyId = user.companyId;
  const now = new Date();

  const [projects, tasks, departments, attendance, timesheets] = await Promise.all([
    prisma.project.findMany({
      where: { companyId, deletedAt: null },
      include: { tasks: { where: { deletedAt: null }, select: { status: true } } },
    }),
    prisma.task.findMany({
      where: { companyId, deletedAt: null },
      include: {
        assignees: { include: { user: { select: { id: true, fullName: true } } } },
      },
    }),
    prisma.department.findMany({
      where: { companyId },
      include: { users: { where: { deletedAt: null }, select: { id: true } } },
    }),
    prisma.attendanceRecord.findMany({
      where: { companyId },
      orderBy: { date: "desc" },
      take: 100,
    }),
    prisma.timesheet.findMany({
      where: { companyId },
      orderBy: { date: "desc" },
      take: 100,
    }),
  ]);

  const totalTasks = tasks.length;
  const completedTasks = tasks.filter((t) => t.status === "COMPLETED").length;
  const overdueTasks = tasks.filter(
    (t) => t.status !== "COMPLETED" && t.dueDate && new Date(t.dueDate) < now
  ).length;
  const taskCompletionRate =
    totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

  const completedProjects = projects.filter((p) => p.status === "COMPLETED").length;
  const projectCompletionRate =
    projects.length > 0 ? Math.round((completedProjects / projects.length) * 100) : 0;

  if (format === "csv") {
    const rows = [
      ["Metric", "Value"],
      ["Total Projects", String(projects.length)],
      ["Project Completion Rate (%)", String(projectCompletionRate)],
      ["Total Tasks", String(totalTasks)],
      ["Completed Tasks", String(completedTasks)],
      ["Overdue Tasks", String(overdueTasks)],
      ["Task Completion Rate (%)", String(taskCompletionRate)],
      ["Attendance Records", String(attendance.length)],
      ["Logged Timesheet Hours", String(timesheets.reduce((s, t) => s + t.hours, 0))],
    ];
    const csv = rows.map((r) => r.map((v) => `"${v}"`).join(",")).join("\n");
    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv",
        "Content-Disposition": `attachment; filename="officeflow-analytics-${now.toISOString().slice(0, 10)}.csv"`,
      },
    });
  }

  const projectBreakdown = projects.map((p) => {
    const pTotal = p.tasks.length;
    const pDone = p.tasks.filter((t) => t.status === "COMPLETED").length;
    return {
      name: p.name,
      total: pTotal,
      completed: pDone,
      rate: pTotal > 0 ? Math.round((pDone / pTotal) * 100) : 0,
    };
  });

  const employeeDistMap = new Map<string, { name: string; assigned: number; completed: number }>();
  for (const t of tasks) {
    for (const a of t.assignees) {
      const curr = employeeDistMap.get(a.userId) ?? {
        name: a.user.fullName,
        assigned: 0,
        completed: 0,
      };
      curr.assigned += 1;
      if (t.status === "COMPLETED") curr.completed += 1;
      employeeDistMap.set(a.userId, curr);
    }
  }

  return NextResponse.json({
    summary: {
      totalProjects: projects.length,
      projectCompletionRate,
      totalTasks,
      completedTasks,
      overdueTasks,
      taskCompletionRate,
      totalDepartments: departments.length,
      totalLoggedHours: timesheets.reduce((s, t) => s + t.hours, 0),
    },
    projectBreakdown,
    employeeDistribution: Array.from(employeeDistMap.values()),
    departmentHeadcount: departments.map((d) => ({
      name: d.name,
      count: d.users.length,
      color: d.color,
    })),
  });
}

