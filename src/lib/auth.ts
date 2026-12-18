import { cookies } from "next/headers";
import { prisma } from "./prisma";
import { hasPermission, Permission } from "./rbac";
import { NextResponse } from "next/server";
import {
  COOKIE_NAME,
  hashPassword,
  verifyPassword,
  signSessionToken,
  verifySessionToken,
  SessionPayload,
} from "./jwt";

export {
  COOKIE_NAME,
  hashPassword,
  verifyPassword,
  signSessionToken,
  verifySessionToken,
};
export type { SessionPayload };

export async function setSessionCookie(token: string) {
  const cookieStore = await cookies();
  cookieStore.set(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: process.env.FORCE_HTTPS_COOKIE === "true",
    maxAge: 60 * 60 * 24 * 7,
  });
}

export async function clearSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.delete(COOKIE_NAME);
}

const sessionCache = new Map<string, { user: Awaited<ReturnType<typeof fetchSessionUser>>; expiresAt: number }>();

async function fetchSessionUser(userId: string, companyId: string) {
  return prisma.user.findFirst({
    where: {
      id: userId,
      companyId,
      deletedAt: null,
      accountStatus: "ACTIVE",
    },
    include: {
      company: true,
      department: true,
    },
  });
}

export function invalidateUserCache(userId: string) {
  sessionCache.delete(userId);
}

export async function getSessionUser() {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  if (!token) return null;

  const payload = await verifySessionToken(token);
  if (!payload) return null;

  const cached = sessionCache.get(payload.userId);
  if (cached && cached.expiresAt > Date.now() && cached.user?.companyId === payload.companyId) {
    return cached.user;
  }

  const user = await fetchSessionUser(payload.userId, payload.companyId);
  if (user) {
    sessionCache.set(payload.userId, { user, expiresAt: Date.now() + 20_000 });
  }

  return user;
}

export async function requireAuth() {
  const user = await getSessionUser();
  if (!user) {
    return {
      user: null,
      error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }
  return { user, error: null };
}

export async function requirePermission(permission: Permission) {
  const { user, error } = await requireAuth();
  if (error || !user) {
    return { user: null, error: error! };
  }
  if (!hasPermission(user.role, permission)) {
    return {
      user: null,
      error: NextResponse.json(
        { error: "Forbidden: insufficient permissions" },
        { status: 403 }
      ),
    };
  }
  return { user, error: null };
}
