import { SignJWT, jwtVerify } from "jose";
import bcrypt from "bcryptjs";

export const COOKIE_NAME = "officeflow_session";

function getJwtSecret(): Uint8Array {
  const secret =
    process.env.JWT_SECRET || "officeflow-dev-secret-key-2026-change-in-prod";
  return new TextEncoder().encode(secret);
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(
  password: string,
  hash: string
): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export interface SessionPayload {
  userId: string;
  companyId: string;
  role: string;
  email: string;
}

export async function signSessionToken(payload: SessionPayload): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(getJwtSecret());
}

export async function verifySessionToken(
  token: string
): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecret());
    if (
      typeof payload.userId === "string" &&
      typeof payload.companyId === "string" &&
      typeof payload.role === "string"
    ) {
      return {
        userId: payload.userId,
        companyId: payload.companyId,
        role: payload.role,
        email: String(payload.email || ""),
      };
    }
    return null;
  } catch {
    return null;
  }
}

