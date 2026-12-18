import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { saveUploadedFile, validateUploadFile } from "@/lib/storage";
import { logActivity } from "@/lib/audit";

export async function GET(req: NextRequest) {
  const { user, error } = await requireAuth();
  if (error || !user) return error!;

  const folder = req.nextUrl.searchParams.get("folder") || undefined;
  const projectId = req.nextUrl.searchParams.get("projectId") || undefined;

  const files = await prisma.fileItem.findMany({
    where: {
      companyId: user.companyId,
      deletedAt: null,
      ...(folder ? { folder } : {}),
      ...(projectId ? { projectId } : {}),
    },
    include: {
      uploader: { select: { id: true, fullName: true } },
      project: { select: { id: true, name: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ files });
}

export async function POST(req: NextRequest) {
  const { user, error } = await requireAuth();
  if (error || !user) return error!;

  try {
    const formData = await req.formData();
    const file = formData.get("file");
    const folder = (formData.get("folder") as string) || "Root";
    const projectId = (formData.get("projectId") as string) || null;

    if (!file || !(file instanceof File)) {
      return NextResponse.json({ error: "File is required" }, { status: 400 });
    }

    const validation = validateUploadFile(file.name, file.size);
    if (!validation.valid) {
      return NextResponse.json({ error: validation.error }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const { storageKey } = await saveUploadedFile(
      user.companyId,
      file.name,
      buffer,
      file.type || "application/octet-stream"
    );

    const record = await prisma.fileItem.create({
      data: {
        companyId: user.companyId,
        uploaderId: user.id,
        projectId: projectId || null,
        folder,
        name: file.name,
        storageKey,
        mimeType: file.type || "application/octet-stream",
        size: file.size,
      },
      include: {
        uploader: { select: { id: true, fullName: true } },
        project: { select: { id: true, name: true } },
      },
    });

    await logActivity({
      companyId: user.companyId,
      userId: user.id,
      action: "FILE_UPLOADED",
      entityType: "FileItem",
      entityId: record.id,
      summary: `${user.fullName} uploaded "${record.name}"`,
    });

    return NextResponse.json({ file: record }, { status: 201 });
  } catch (err) {
    console.error("File upload error:", err);
    return NextResponse.json({ error: "Upload failed" }, { status: 500 });
  }
}

