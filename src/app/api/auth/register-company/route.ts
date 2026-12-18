import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { hashPassword, signSessionToken, setSessionCookie } from "@/lib/auth";
import { logActivity } from "@/lib/audit";

const registerSchema = z.object({
  companyName: z.string().min(2).max(80),
  industry: z.string().optional(),
  fullName: z.string().min(2).max(80),
  email: z.string().email(),
  password: z.string().min(8, "Password must be at least 8 characters"),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid input" },
        { status: 400 }
      );
    }

    const email = parsed.data.email.toLowerCase().trim();
    const existingUser = await prisma.user.findUnique({ where: { email } });
    if (existingUser) {
      return NextResponse.json(
        { error: "An account with this email already exists." },
        { status: 409 }
      );
    }

    const baseSlug = parsed.data.companyName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    const slug = `${baseSlug || "company"}-${Math.random().toString(36).slice(2, 6)}`;
    const passwordHash = await hashPassword(parsed.data.password);

    const result = await prisma.$transaction(async (tx) => {
      const company = await tx.company.create({
        data: {
          name: parsed.data.companyName.trim(),
          slug,
          industry: parsed.data.industry || "Technology",
          workspaces: {
            create: {
              name: `${parsed.data.companyName.trim()} HQ`,
              slug: "main",
              isDefault: true,
            },
          },
          subscription: {
            create: {
              plan: "PRO",
              status: "TRIALING",
              maxSeats: 50,
              storageGb: 50,
              currentPeriodEnd: new Date(Date.now() + 14 * 86400000),
            },
          },
        },
      });

      const dept = await tx.department.create({
        data: {
          companyId: company.id,
          name: "General",
          description: "Default company department",
          color: "#6258E8",
        },
      });

      const user = await tx.user.create({
        data: {
          companyId: company.id,
          departmentId: dept.id,
          employeeCode: "EMP-001",
          email,
          passwordHash,
          fullName: parsed.data.fullName.trim(),
          designation: "Workspace Administrator",
          role: "COMPANY_ADMIN",
          availability: "ONLINE",
        },
      });

      await tx.channel.create({
        data: {
          companyId: company.id,
          name: "general",
          description: "Company-wide collaboration channel",
          type: "PUBLIC",
          members: {
            create: { userId: user.id, role: "ADMIN" },
          },
        },
      });

      return { company, user };
    });

    const token = await signSessionToken({
      userId: result.user.id,
      companyId: result.company.id,
      role: result.user.role,
      email: result.user.email,
    });
    await setSessionCookie(token);

    await logActivity({
      companyId: result.company.id,
      userId: result.user.id,
      action: "COMPANY_REGISTERED",
      entityType: "Company",
      entityId: result.company.id,
      summary: `Registered new company workspace ${result.company.name}`,
    });

    return NextResponse.json(
      {
        user: {
          id: result.user.id,
          fullName: result.user.fullName,
          email: result.user.email,
          role: result.user.role,
          companyId: result.company.id,
          companyName: result.company.name,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("Register company error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

