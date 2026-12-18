import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { user, error } = await requireAuth();
  if (error || !user) return error!;

  const { id } = await context.params;
  const existing = await prisma.meeting.findFirst({
    where: { id, companyId: user.companyId },
  });
  if (!existing) {
    return NextResponse.json({ error: "Meeting not found" }, { status: 404 });
  }

  const body = await req.json();
  const data: Record<string, unknown> = {};
  if (typeof body.status === "string") data.status = body.status;
  if (typeof body.notes === "string") data.notes = body.notes;
  if (Array.isArray(body.actionItems)) {
    data.actionItems = JSON.stringify(body.actionItems);
  }

  const updated = await prisma.meeting.update({
    where: { id: existing.id },
    data,
  });

  return NextResponse.json({ meeting: updated });
}

