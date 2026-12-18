import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { hashPassword, invalidateUserCache, requirePermission } from "@/lib/auth";
import { logActivity } from "@/lib/audit";
import { invalidateCompanyCache } from "@/lib/cache";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { user, error } = await requirePermission("employees:manage");
  if (error || !user) return error!;

  const { id } = await context.params;
  const target = await prisma.user.findFirst({
    where: { id, companyId: user.companyId, deletedAt: null },
  });
  if (!target) {
    return NextResponse.json({ error: "Employee not found" }, { status: 404 });
  }

  const body = await req.json();
  const data: Record<string, unknown> = {};
  if (typeof body.fullName === "string" && body.fullName.trim().length >= 2) {
    data.fullName = body.fullName.trim();
  }
  if (typeof body.email === "string" && body.email.includes("@")) {
    const normalizedEmail = body.email.toLowerCase().trim();
    if (normalizedEmail !== target.email) {
      const dup = await prisma.user.findUnique({ where: { email: normalizedEmail } });
      if (dup) {
        return NextResponse.json(
          { error: "Another user already uses this email." },
          { status: 409 }
        );
      }
      data.email = normalizedEmail;
    }
  }
  const allowedRoles = ["COMPANY_ADMIN", "MANAGER", "TEAM_LEADER", "EMPLOYEE"];
  if (typeof body.role === "string") {
    if (!allowedRoles.includes(body.role)) {
      return NextResponse.json({ error: "Invalid role specified" }, { status: 400 });
    }
    data.role = body.role;
  }
  if (typeof body.designation === "string") data.designation = body.designation.trim() || "Team Member";
  if (typeof body.accountStatus === "string") data.accountStatus = body.accountStatus;
  if ("departmentId" in body) data.departmentId = body.departmentId || null;
  if ("phone" in body) data.phone = body.phone || null;
  if ("location" in body) data.location = body.location || null;
  if (typeof body.password === "string" && body.password.trim().length >= 6) {
    const cleanPass = body.password.trim();
    data.passwordHash = await hashPassword(cleanPass);
    data.visiblePassword = cleanPass;
  }

  const updated = await prisma.user.update({
    where: { id: target.id },
    data,
    include: { department: { select: { id: true, name: true, color: true } } },
  });

  invalidateUserCache(target.id);
  invalidateCompanyCache(user.companyId, ["users:", "dashboard:", "admin:"]);

  void logActivity({
    companyId: user.companyId,
    userId: user.id,
    action: "EMPLOYEE_UPDATED",
    entityType: "User",
    entityId: target.id,
    summary: `${user.fullName} updated profile/role for ${target.fullName}`,
  });

  return NextResponse.json({
    user: {
      id: updated.id,
      employeeCode: updated.employeeCode,
      fullName: updated.fullName,
      email: updated.email,
      role: updated.role,
      designation: updated.designation,
      availability: updated.availability,
      accountStatus: updated.accountStatus,
      phone: updated.phone,
      location: updated.location,
      joiningDate: updated.joiningDate,
      department: updated.department,
      visiblePassword: updated.visiblePassword,
    },
  });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { user, error } = await requirePermission("employees:manage");
  if (error || !user) return error!;

  const { id } = await context.params;
  if (id === user.id) {
    return NextResponse.json(
      { error: "Cannot delete your own active account." },
      { status: 400 }
    );
  }

  const target = await prisma.user.findFirst({
    where: { id, companyId: user.companyId, deletedAt: null },
  });
  if (!target) {
    return NextResponse.json({ error: "Employee not found" }, { status: 404 });
  }

  await prisma.user.update({
    where: { id: target.id },
    data: { deletedAt: new Date(), accountStatus: "SUSPENDED" },
  });

  invalidateUserCache(target.id);
  invalidateCompanyCache(user.companyId, ["users:", "dashboard:", "admin:"]);

  await logActivity({
    companyId: user.companyId,
    userId: user.id,
    action: "EMPLOYEE_REMOVED",
    entityType: "User",
    entityId: target.id,
    summary: `${user.fullName} deactivated ${target.fullName}`,
  });

  return NextResponse.json({ ok: true });
}

