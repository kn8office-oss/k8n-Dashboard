import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";

export async function GET() {
  const { user, error } = await requireAuth();
  if (error || !user) return error!;

  const documents = await prisma.document.findMany({
    where: { companyId: user.companyId, deletedAt: null },
    include: {
      author: { select: { id: true, fullName: true } },
      project: { select: { id: true, name: true } },
    },
    orderBy: [{ isPinned: "desc" }, { updatedAt: "desc" }],
  });

  return NextResponse.json({ documents });
}

export async function POST(req: NextRequest) {
  const { user, error } = await requireAuth();
  if (error || !user) return error!;

  const body = await req.json();
  const title = typeof body.title === "string" ? body.title.trim() : "";
  if (!title) {
    return NextResponse.json({ error: "Document title is required" }, { status: 400 });
  }

  const doc = await prisma.document.create({
    data: {
      companyId: user.companyId,
      authorId: user.id,
      projectId: body.projectId || null,
      title,
      content: typeof body.content === "string" ? body.content : "",
      folder: typeof body.folder === "string" ? body.folder : "General",
      isPinned: Boolean(body.isPinned),
    },
    include: {
      author: { select: { id: true, fullName: true } },
      project: { select: { id: true, name: true } },
    },
  });

  return NextResponse.json({ document: doc }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const { user, error } = await requireAuth();
  if (error || !user) return error!;

  const body = await req.json();
  if (!body.id) {
    return NextResponse.json({ error: "Document id required" }, { status: 400 });
  }

  const existing = await prisma.document.findFirst({
    where: { id: body.id, companyId: user.companyId, deletedAt: null },
  });
  if (!existing) {
    return NextResponse.json({ error: "Document not found" }, { status: 404 });
  }

  const updated = await prisma.document.update({
    where: { id: existing.id },
    data: {
      ...(typeof body.title === "string" ? { title: body.title.trim() } : {}),
      ...(typeof body.content === "string" ? { content: body.content } : {}),
      ...(typeof body.folder === "string" ? { folder: body.folder } : {}),
      ...(typeof body.isPinned === "boolean" ? { isPinned: body.isPinned } : {}),
    },
    include: {
      author: { select: { id: true, fullName: true } },
    },
  });

  return NextResponse.json({ document: updated });
}

