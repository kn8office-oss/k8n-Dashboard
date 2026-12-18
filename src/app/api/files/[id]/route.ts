import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { deleteUploadedFile, readUploadedFile } from "@/lib/storage";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { user, error } = await requireAuth();
  if (error || !user) return error!;

  const { id } = await context.params;
  const file = await prisma.fileItem.findFirst({
    where: { id, companyId: user.companyId, deletedAt: null },
  });
  if (!file) {
    return NextResponse.json({ error: "File not found" }, { status: 404 });
  }

  const buffer = await readUploadedFile(file.storageKey);
  if (!buffer) {
    return NextResponse.json({ error: "Stored file missing" }, { status: 404 });
  }

  return new NextResponse(new Uint8Array(buffer), {
    headers: {
      "Content-Type": file.mimeType,
      "Content-Disposition": `inline; filename="${encodeURIComponent(file.name)}"`,
    },
  });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { user, error } = await requireAuth();
  if (error || !user) return error!;

  const { id } = await context.params;
  const file = await prisma.fileItem.findFirst({
    where: { id, companyId: user.companyId, deletedAt: null },
  });
  if (!file) {
    return NextResponse.json({ error: "File not found" }, { status: 404 });
  }

  await prisma.fileItem.update({
    where: { id: file.id },
    data: { deletedAt: new Date() },
  });
  await deleteUploadedFile(file.storageKey);

  return NextResponse.json({ ok: true });
}

