import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth, requirePermission } from "@/lib/auth";
import { logActivity } from "@/lib/audit";
import { getOrSetCache, invalidateCompanyCache } from "@/lib/cache";

export async function GET() {
  const { user, error } = await requireAuth();
  if (error || !user) return error!;

  const todayStr = new Date().toISOString().slice(0, 10);

  const payload = await getOrSetCache(
    `${user.companyId}:admin:${todayStr}`,
    15_000,
    async () => {
      const [company, subscription, activityLogs, announcements, employees, todayAttendance] =
        await Promise.all([
          prisma.company.findUnique({
            where: { id: user.companyId },
            include: { workspaces: true },
          }),
          prisma.subscription.findUnique({
            where: { companyId: user.companyId },
          }),
          prisma.activityLog.findMany({
            where: { companyId: user.companyId },
            include: { user: { select: { id: true, fullName: true, role: true } } },
            orderBy: { createdAt: "desc" },
            take: 60,
          }),
          prisma.announcement.findMany({
            where: { companyId: user.companyId },
            include: { author: { select: { id: true, fullName: true } } },
            orderBy: { createdAt: "desc" },
            take: 20,
          }),
          prisma.user.findMany({
            where: { companyId: user.companyId, deletedAt: null, accountStatus: "ACTIVE" },
            select: {
              id: true,
              fullName: true,
              employeeCode: true,
              designation: true,
              availability: true,
              department: { select: { name: true } },
            },
            orderBy: { fullName: "asc" },
          }),
          prisma.attendanceRecord.findMany({
            where: { companyId: user.companyId, date: todayStr },
          }),
        ]);

      const attMap = new Map(todayAttendance.map((a) => [a.userId, a]));
      const attendanceMonitor = employees.map((emp) => {
        const rec = attMap.get(emp.id);
        return {
          userId: emp.id,
          employeeCode: emp.employeeCode,
          fullName: emp.fullName,
          designation: emp.designation,
          department: emp.department?.name || "General",
          availability: emp.availability,
          date: todayStr,
          status: rec ? rec.status : "NOT_CHECKED_IN",
          checkInAt: rec?.checkInAt || null,
          checkOutAt: rec?.checkOutAt || null,
          breakMinutes: rec?.breakMinutes ?? 0,
          totalMinutes: rec?.totalMinutes ?? 0,
        };
      });

      return {
        company,
        subscription,
        activityLogs,
        announcements,
        attendanceMonitor,
      };
    }
  );

  return NextResponse.json(payload);
}

export async function PATCH(req: NextRequest) {
  const { user, error } = await requirePermission("company:manage");
  if (error || !user) return error!;

  const body = await req.json();
  if (typeof body.companyName === "string" && body.companyName.trim().length >= 2) {
    await prisma.company.update({
      where: { id: user.companyId },
      data: {
        name: body.companyName.trim(),
        ...(typeof body.industry === "string" ? { industry: body.industry } : {}),
        ...(typeof body.size === "string" ? { size: body.size } : {}),
      },
    });
  }

  if (typeof body.plan === "string") {
    await prisma.subscription.update({
      where: { companyId: user.companyId },
      data: {
        plan: body.plan,
        maxSeats: body.plan === "ENTERPRISE" ? 1000 : body.plan === "PRO" ? 100 : 20,
        storageGb: body.plan === "ENTERPRISE" ? 1000 : body.plan === "PRO" ? 100 : 10,
      },
    });
  }

  await logActivity({
    companyId: user.companyId,
    userId: user.id,
    action: "COMPANY_SETTINGS_UPDATED",
    entityType: "Company",
    entityId: user.companyId,
    summary: `${user.fullName} updated company settings`,
  });

  invalidateCompanyCache(user.companyId, ["admin:", "dashboard:"]);

  return NextResponse.json({ ok: true });
}

export async function POST(req: NextRequest) {
  const { user, error } = await requirePermission("announcements:create");
  if (error || !user) return error!;

  const body = await req.json();
  const title = typeof body.title === "string" ? body.title.trim() : "";
  const content = typeof body.content === "string" ? body.content.trim() : "";
  if (!title || !content) {
    return NextResponse.json({ error: "Title and content required" }, { status: 400 });
  }

  const announcement = await prisma.announcement.create({
    data: {
      companyId: user.companyId,
      authorId: user.id,
      title,
      content,
      priority: body.priority === "IMPORTANT" ? "IMPORTANT" : "NORMAL",
    },
    include: { author: { select: { id: true, fullName: true } } },
  });

  invalidateCompanyCache(user.companyId, ["admin:", "dashboard:"]);

  return NextResponse.json({ announcement }, { status: 201 });
}

