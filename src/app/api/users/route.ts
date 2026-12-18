import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth, requirePermission, hashPassword } from "@/lib/auth";
import { hasPermission } from "@/lib/rbac";
import { logActivity } from "@/lib/audit";
import { getOrSetCache, invalidateCompanyCache } from "@/lib/cache";

const createUserSchema = z.object({
  fullName: z.string().min(2),
  email: z.string().email().optional().or(z.literal("")),
  designation: z.string().optional().default("Team Member"),
  role: z.enum(["COMPANY_ADMIN", "MANAGER", "TEAM_LEADER", "EMPLOYEE"]).default("EMPLOYEE"),
  departmentId: z.string().optional().nullable(),
  phone: z.string().optional().nullable(),
  location: z.string().optional().nullable(),
  password: z.string().min(6).default("Password123!"),
});

export async function GET(req: NextRequest) {
  const { user, error } = await requireAuth();
  if (error || !user) return error!;

  const search = req.nextUrl.searchParams.get("q")?.trim().toLowerCase() || "";
  const departmentId = req.nextUrl.searchParams.get("departmentId") || undefined;

  const users = await getOrSetCache(
    `${user.companyId}:users:${departmentId || "all"}`,
    15_000,
    () =>
      prisma.user.findMany({
        where: {
          companyId: user.companyId,
          deletedAt: null,
          ...(departmentId ? { departmentId } : {}),
        },
        include: {
          department: { select: { id: true, name: true, color: true } },
          manager: { select: { id: true, fullName: true } },
        },
        orderBy: { createdAt: "asc" },
      })
  );

  const filtered = search
    ? users.filter(
        (u) =>
          u.fullName.toLowerCase().includes(search) ||
          u.email.toLowerCase().includes(search) ||
          u.designation.toLowerCase().includes(search) ||
          u.employeeCode.toLowerCase().includes(search)
      )
    : users;

  const canSeePasswords = hasPermission(user.role, "employees:manage");

  return NextResponse.json({
    users: filtered.map((u) => ({
      id: u.id,
      employeeCode: u.employeeCode,
      fullName: u.fullName,
      email: u.email,
      role: u.role,
      designation: u.designation,
      availability: u.availability,
      accountStatus: u.accountStatus,
      phone: u.phone,
      location: u.location,
      joiningDate: u.joiningDate,
      department: u.department,
      manager: u.manager,
      ...(canSeePasswords ? { visiblePassword: u.visiblePassword } : {}),
    })),
  });
}

export async function POST(req: NextRequest) {
  const { user, error } = await requirePermission("employees:invite");
  if (error || !user) return error!;

  try {
    const body = await req.json();
    const parsed = createUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid employee data" },
        { status: 400 }
      );
    }

    const slugify = (s: string) =>
      s
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, ".")
        .replace(/^\.+|\.+$/g, "");

    let email = parsed.data.email?.toLowerCase().trim() || "";
    if (!email) {
      const namePart = slugify(parsed.data.fullName.split(" ")[0] || "member");
      const desigPart = slugify(parsed.data.designation || "staff");
      const domain = `${user.company.slug.replace(/[^a-z0-9-]/g, "")}.io`;
      email = `${namePart}.${desigPart}@${domain}`;
      const dup = await prisma.user.findUnique({ where: { email } });
      if (dup) {
        email = `${namePart}.${desigPart}.${Math.floor(10 + Math.random() * 90)}@${domain}`;
      }
    }

    const exists = await prisma.user.findUnique({ where: { email } });
    if (exists) {
      return NextResponse.json(
        { error: "An employee with this email already exists." },
        { status: 409 }
      );
    }

    const count = await prisma.user.count({ where: { companyId: user.companyId } });
    const employeeCode = `EMP-${String(count + 1).padStart(3, "0")}`;
    const passwordHash = await hashPassword(parsed.data.password);

    const created = await prisma.user.create({
      data: {
        companyId: user.companyId,
        departmentId: parsed.data.departmentId || null,
        employeeCode,
        email,
        passwordHash,
        visiblePassword: parsed.data.password,
        fullName: parsed.data.fullName.trim(),
        designation: (parsed.data.designation || "Team Member").trim(),
        role: parsed.data.role,
        phone: parsed.data.phone || null,
        location: parsed.data.location || null,
        availability: "OFFLINE",
      },
      include: { department: true },
    });

    // Add to #general channel if it exists
    const generalChannel = await prisma.channel.findFirst({
      where: { companyId: user.companyId, name: "general" },
    });
    if (generalChannel) {
      await prisma.channelMember
        .create({
          data: { channelId: generalChannel.id, userId: created.id },
        })
        .catch(() => {});
    }

    void logActivity({
      companyId: user.companyId,
      userId: user.id,
      action: "EMPLOYEE_ADDED",
      entityType: "User",
      entityId: created.id,
      summary: `${user.fullName} added ${created.fullName} (${created.role})`,
    });

    invalidateCompanyCache(user.companyId, ["users:", "dashboard:", "admin:"]);

    return NextResponse.json({ user: created }, { status: 201 });
  } catch (err) {
    console.error("Create employee error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

