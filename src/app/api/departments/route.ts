import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth, requirePermission } from "@/lib/auth";
import { logActivity } from "@/lib/audit";

const deptSchema = z.object({
  name: z.string().min(2).max(60),
  description: z.string().optional(),
  color: z.string().default("#6258E8"),
});

export async function GET() {
  const { user, error } = await requireAuth();
  if (error || !user) return error!;

  const departments = await prisma.department.findMany({
    where: { companyId: user.companyId },
    include: {
      _count: { select: { users: true, channels: true } },
    },
    orderBy: { name: "asc" },
  });

  return NextResponse.json({ departments });
}

export async function POST(req: NextRequest) {
  const { user, error } = await requirePermission("departments:manage");
  if (error || !user) return error!;

  const body = await req.json();
  const parsed = deptSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid department data" },
      { status: 400 }
    );
  }

  const department = await prisma.department.create({
    data: {
      companyId: user.companyId,
      name: parsed.data.name.trim(),
      description: parsed.data.description,
      color: parsed.data.color,
    },
  });

  await logActivity({
    companyId: user.companyId,
    userId: user.id,
    action: "DEPARTMENT_CREATED",
    entityType: "Department",
    entityId: department.id,
    summary: `${user.fullName} created department ${department.name}`,
  });

  return NextResponse.json({ department }, { status: 201 });
}

