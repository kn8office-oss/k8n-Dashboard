import { NextRequest, NextResponse } from "next/server";
import { hashPassword, invalidateUserCache, requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getRolePermissions } from "@/lib/rbac";
import { getOrSetCache, invalidateCompanyCache } from "@/lib/cache";

export async function GET() {
  const { user, error } = await requireAuth();
  if (error || !user) return error!;

  const unreadNotifications = await getOrSetCache(
    `${user.companyId}:notifCount:${user.id}`,
    10_000,
    () =>
      prisma.notification.count({
        where: { userId: user.id, isRead: false },
      })
  );

  return NextResponse.json({
    user: {
      id: user.id,
      fullName: user.fullName,
      email: user.email,
      employeeCode: user.employeeCode,
      role: user.role,
      designation: user.designation,
      availability: user.availability,
      phone: user.phone,
      location: user.location,
      avatarUrl: user.avatarUrl,
      department: user.department,
      company: {
        id: user.company.id,
        name: user.company.name,
        slug: user.company.slug,
      },
      permissions: getRolePermissions(user.role),
      unreadNotifications,
    },
  });
}

export async function PATCH(req: NextRequest) {
  const { user, error } = await requireAuth();
  if (error || !user) return error!;

  const body = await req.json();
  const allowedAvail = ["ONLINE", "BUSY", "IN_MEETING", "AWAY", "OFFLINE"];
  const data: Record<string, string> = {};

  if (body.availability && allowedAvail.includes(body.availability)) {
    data.availability = body.availability;
  }
  if (typeof body.fullName === "string" && body.fullName.trim().length >= 2) {
    data.fullName = body.fullName.trim();
  }
  if (typeof body.phone === "string") data.phone = body.phone.trim();
  if (typeof body.location === "string") data.location = body.location.trim();
  if (typeof body.newPassword === "string" && body.newPassword.trim().length >= 6) {
    const cleanPass = body.newPassword.trim();
    data.passwordHash = await hashPassword(cleanPass);
    data.visiblePassword = cleanPass;
  }

  const updated = await prisma.user.update({
    where: { id: user.id },
    data,
    select: {
      id: true,
      fullName: true,
      availability: true,
      phone: true,
      location: true,
    },
  });

  invalidateUserCache(user.id);
  invalidateCompanyCache(user.companyId, ["users:", "admin:", "dashboard:"]);

  if (data.availability) {
    const io = (globalThis as unknown as {
      __officeflowIo?: { to: (r: string) => { emit: (e: string, p: unknown) => void } };
    }).__officeflowIo;
    if (io) {
      io.to(`company:${user.companyId}`).emit("presence:changed", {
        userId: user.id,
        availability: data.availability,
      });
    }
  }

  return NextResponse.json({ user: updated });
}

