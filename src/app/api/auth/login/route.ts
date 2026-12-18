import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { verifyPassword, signSessionToken, setSessionCookie } from "@/lib/auth";
import { logActivity } from "@/lib/audit";

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

const loginAttempts = new Map<string, { count: number; resetAt: number }>();

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Valid email and password are required." },
        { status: 400 }
      );
    }

    const emailKey = parsed.data.email.toLowerCase().trim();
    const attempt = loginAttempts.get(emailKey);
    if (attempt && attempt.resetAt > Date.now() && attempt.count >= 10) {
      return NextResponse.json(
        { error: "Too many failed login attempts. Please try again in 5 minutes." },
        { status: 429 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { email: emailKey },
      include: { company: true, department: true },
    });

    if (!user || user.deletedAt || user.accountStatus !== "ACTIVE") {
      loginAttempts.set(emailKey, {
        count: (attempt && attempt.resetAt > Date.now() ? attempt.count : 0) + 1,
        resetAt: attempt && attempt.resetAt > Date.now() ? attempt.resetAt : Date.now() + 300_000,
      });
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 }
      );
    }

    const valid = await verifyPassword(parsed.data.password, user.passwordHash);
    if (!valid) {
      loginAttempts.set(emailKey, {
        count: (attempt && attempt.resetAt > Date.now() ? attempt.count : 0) + 1,
        resetAt: attempt && attempt.resetAt > Date.now() ? attempt.resetAt : Date.now() + 300_000,
      });
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 }
      );
    }

    loginAttempts.delete(emailKey);

    const token = await signSessionToken({
      userId: user.id,
      companyId: user.companyId,
      role: user.role,
      email: user.email,
    });

    await setSessionCookie(token);
    await prisma.user.update({
      where: { id: user.id },
      data: { lastSeenAt: new Date(), availability: "ONLINE" },
    });

    await logActivity({
      companyId: user.companyId,
      userId: user.id,
      action: "LOGIN",
      entityType: "User",
      entityId: user.id,
      summary: `${user.fullName} signed in to ${user.company.name}`,
    });

    return NextResponse.json({
      user: {
        id: user.id,
        fullName: user.fullName,
        email: user.email,
        role: user.role,
        designation: user.designation,
        availability: "ONLINE",
        companyId: user.companyId,
        companyName: user.company.name,
      },
    });
  } catch (err) {
    console.error("Login error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

