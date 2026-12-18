import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { hasPermission } from "@/lib/rbac";
import { createNotification, logActivity } from "@/lib/audit";
import { invalidateCompanyCache } from "@/lib/cache";

export async function GET() {
  const { user, error } = await requireAuth();
  if (error || !user) return error!;

  const canViewTeam = hasPermission(user.role, "attendance:read_team");
  const todayStr = new Date().toISOString().slice(0, 10);

  const [todayRecord, records, timesheets, leaveRequests] = await Promise.all([
    prisma.attendanceRecord.findUnique({
      where: { userId_date: { userId: user.id, date: todayStr } },
    }),
    prisma.attendanceRecord.findMany({
      where: {
        companyId: user.companyId,
        ...(canViewTeam ? {} : { userId: user.id }),
      },
      include: { user: { select: { id: true, fullName: true, designation: true } } },
      orderBy: { date: "desc" },
      take: 40,
    }),
    prisma.timesheet.findMany({
      where: {
        companyId: user.companyId,
        ...(canViewTeam ? {} : { userId: user.id }),
      },
      include: { user: { select: { id: true, fullName: true } } },
      orderBy: { date: "desc" },
      take: 40,
    }),
    prisma.leaveRequest.findMany({
      where: {
        companyId: user.companyId,
        ...(canViewTeam ? {} : { userId: user.id }),
      },
      include: {
        user: { select: { id: true, fullName: true, designation: true } },
        approver: { select: { id: true, fullName: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 30,
    }),
  ]);

  return NextResponse.json({
    todayRecord,
    records,
    timesheets,
    leaveRequests,
  });
}

export async function POST(req: NextRequest) {
  const { user, error } = await requireAuth();
  if (error || !user) return error!;

  const body = await req.json();
  const todayStr = new Date().toISOString().slice(0, 10);

  if (body.action === "CHECK_IN") {
    const existing = await prisma.attendanceRecord.findUnique({
      where: { userId_date: { userId: user.id, date: todayStr } },
    });
    if (existing?.checkInAt) {
      return NextResponse.json({ error: "Already checked in today." }, { status: 400 });
    }
    const record = await prisma.attendanceRecord.upsert({
      where: { userId_date: { userId: user.id, date: todayStr } },
      update: { checkInAt: new Date(), status: body.status || "PRESENT" },
      create: {
        companyId: user.companyId,
        userId: user.id,
        date: todayStr,
        checkInAt: new Date(),
        status: body.status || "PRESENT",
      },
    });
    invalidateCompanyCache(user.companyId, ["admin:"]);
    return NextResponse.json({ record });
  }

  if (body.action === "CHECK_OUT") {
    const existing = await prisma.attendanceRecord.findUnique({
      where: { userId_date: { userId: user.id, date: todayStr } },
    });
    if (!existing || !existing.checkInAt) {
      return NextResponse.json({ error: "You must check in first." }, { status: 400 });
    }
    const now = new Date();
    const totalMinutes = Math.max(
      0,
      Math.round((now.getTime() - existing.checkInAt.getTime()) / 60000) -
        existing.breakMinutes
    );
    const record = await prisma.attendanceRecord.update({
      where: { id: existing.id },
      data: { checkOutAt: now, totalMinutes },
    });
    invalidateCompanyCache(user.companyId, ["admin:"]);
    return NextResponse.json({ record });
  }

  if (body.action === "ADD_BREAK") {
    const mins = Number(body.minutes) || 15;
    const existing = await prisma.attendanceRecord.findUnique({
      where: { userId_date: { userId: user.id, date: todayStr } },
    });
    if (!existing) {
      return NextResponse.json({ error: "Check in before logging a break." }, { status: 400 });
    }
    const record = await prisma.attendanceRecord.update({
      where: { id: existing.id },
      data: { breakMinutes: existing.breakMinutes + mins },
    });
    invalidateCompanyCache(user.companyId, ["admin:"]);
    return NextResponse.json({ record });
  }

  if (body.action === "LOG_TIMESHEET") {
    const ts = await prisma.timesheet.create({
      data: {
        companyId: user.companyId,
        userId: user.id,
        projectName: String(body.projectName || "General"),
        taskTitle: String(body.taskTitle || "Workspace Task"),
        date: String(body.date || todayStr),
        hours: Math.max(0.25, Number(body.hours) || 1),
        description: body.description || null,
        status: "SUBMITTED",
      },
    });
    return NextResponse.json({ timesheet: ts }, { status: 201 });
  }

  if (body.action === "REQUEST_LEAVE") {
    const leave = await prisma.leaveRequest.create({
      data: {
        companyId: user.companyId,
        userId: user.id,
        type: String(body.type || "ANNUAL"),
        startDate: String(body.startDate || todayStr),
        endDate: String(body.endDate || todayStr),
        reason: String(body.reason || "Personal leave"),
      },
    });

    // Notify admins/managers
    const approvers = await prisma.user.findMany({
      where: {
        companyId: user.companyId,
        role: { in: ["COMPANY_ADMIN", "MANAGER", "SUPER_ADMIN"] },
        id: { not: user.id },
      },
      take: 5,
    });
    for (const app of approvers) {
      await createNotification({
        companyId: user.companyId,
        userId: app.id,
        type: "APPROVAL",
        title: "Leave approval requested",
        body: `${user.fullName} requested ${leave.type} leave (${leave.startDate} to ${leave.endDate})`,
        link: "/attendance",
      });
    }

    return NextResponse.json({ leaveRequest: leave }, { status: 201 });
  }

  return NextResponse.json({ error: "Unsupported action" }, { status: 400 });
}

export async function PATCH(req: NextRequest) {
  const { user, error } = await requireAuth();
  if (error || !user) return error!;

  if (!hasPermission(user.role, "attendance:approve")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  if (body.leaveId && ["APPROVED", "REJECTED"].includes(body.status)) {
    const existingLeave = await prisma.leaveRequest.findFirst({
      where: { id: body.leaveId, companyId: user.companyId },
    });
    if (!existingLeave) {
      return NextResponse.json({ error: "Leave request not found" }, { status: 404 });
    }
    const leave = await prisma.leaveRequest.update({
      where: { id: existingLeave.id },
      data: { status: body.status, approverId: user.id },
    });
    await createNotification({
      companyId: user.companyId,
      userId: leave.userId,
      type: "APPROVAL",
      title: `Leave request ${body.status.toLowerCase()}`,
      body: `${user.fullName} ${body.status.toLowerCase()} your leave request.`,
      link: "/attendance",
    });
    void logActivity({
      companyId: user.companyId,
      userId: user.id,
      action: `LEAVE_${body.status}`,
      entityType: "LeaveRequest",
      entityId: leave.id,
      summary: `${user.fullName} ${body.status.toLowerCase()} leave request`,
    });
    return NextResponse.json({ leaveRequest: leave });
  }

  if (body.timesheetId && ["APPROVED", "REJECTED"].includes(body.status)) {
    const existingTs = await prisma.timesheet.findFirst({
      where: { id: body.timesheetId, companyId: user.companyId },
    });
    if (!existingTs) {
      return NextResponse.json({ error: "Timesheet not found" }, { status: 404 });
    }
    const ts = await prisma.timesheet.update({
      where: { id: existingTs.id },
      data: { status: body.status },
    });
    return NextResponse.json({ timesheet: ts });
  }

  return NextResponse.json({ error: "Invalid request" }, { status: 400 });
}

