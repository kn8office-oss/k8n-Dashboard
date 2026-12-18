import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const { user, error } = await requireAuth();
  if (error || !user) return error!;

  const q = req.nextUrl.searchParams.get("q")?.trim() || "";
  if (q.length < 2) {
    return NextResponse.json({ results: [] });
  }

  const companyId = user.companyId;
  const lower = q.toLowerCase();

  const [tasks, projects, users, channels, documents] = await Promise.all([
    prisma.task.findMany({
      where: { companyId, deletedAt: null },
      select: { id: true, title: true, status: true },
      take: 25,
    }),
    prisma.project.findMany({
      where: { companyId, deletedAt: null },
      select: { id: true, name: true, status: true },
      take: 15,
    }),
    prisma.user.findMany({
      where: { companyId, deletedAt: null },
      select: { id: true, fullName: true, designation: true },
      take: 25,
    }),
    prisma.channel.findMany({
      where: { companyId },
      select: { id: true, name: true, type: true },
      take: 15,
    }),
    prisma.document.findMany({
      where: { companyId, deletedAt: null },
      select: { id: true, title: true, folder: true },
      take: 15,
    }),
  ]);

  const results = [
    ...tasks
      .filter((t) => t.title.toLowerCase().includes(lower))
      .slice(0, 5)
      .map((t) => ({
        type: "Task",
        id: t.id,
        title: t.title,
        subtitle: t.status.replace("_", " "),
        href: "/tasks",
      })),
    ...projects
      .filter((p) => p.name.toLowerCase().includes(lower))
      .slice(0, 4)
      .map((p) => ({
        type: "Project",
        id: p.id,
        title: p.name,
        subtitle: p.status,
        href: `/projects/${p.id}`,
      })),
    ...users
      .filter(
        (u) =>
          u.fullName.toLowerCase().includes(lower) ||
          u.designation.toLowerCase().includes(lower)
      )
      .slice(0, 4)
      .map((u) => ({
        type: "Employee",
        id: u.id,
        title: u.fullName,
        subtitle: u.designation,
        href: "/team",
      })),
    ...channels
      .filter((c) => c.name.toLowerCase().includes(lower))
      .slice(0, 3)
      .map((c) => ({
        type: "Channel",
        id: c.id,
        title: `#${c.name}`,
        subtitle: c.type,
        href: "/channels",
      })),
    ...documents
      .filter((d) => d.title.toLowerCase().includes(lower))
      .slice(0, 3)
      .map((d) => ({
        type: "Document",
        id: d.id,
        title: d.title,
        subtitle: d.folder,
        href: "/documents",
      })),
  ];

  return NextResponse.json({ results });
}

