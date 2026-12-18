import { NextResponse } from "next/server";
import { clearSessionCookie, getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function POST() {
  const user = await getSessionUser();
  if (user) {
    await prisma.user
      .update({
        where: { id: user.id },
        data: { availability: "OFFLINE" },
      })
      .catch(() => {});
  }
  await clearSessionCookie();
  return NextResponse.json({ ok: true });
}

