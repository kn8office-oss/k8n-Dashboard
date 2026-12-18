import { prisma } from "./prisma";

export async function logActivity(params: {
  companyId: string;
  userId?: string;
  action: string;
  entityType: string;
  entityId?: string;
  summary: string;
  metadata?: Record<string, unknown>;
}) {
  try {
    await prisma.activityLog.create({
      data: {
        companyId: params.companyId,
        userId: params.userId,
        action: params.action,
        entityType: params.entityType,
        entityId: params.entityId,
        summary: params.summary,
        metadata: JSON.stringify(params.metadata ?? {}),
      },
    });
  } catch (err) {
    console.error("Failed to log activity:", err);
  }
}

export async function createNotification(params: {
  companyId: string;
  userId: string;
  type: string;
  title: string;
  body: string;
  link?: string;
}) {
  try {
    const notification = await prisma.notification.create({
      data: {
        companyId: params.companyId,
        userId: params.userId,
        type: params.type,
        title: params.title,
        body: params.body,
        link: params.link,
      },
    });

    // Emit via global Socket.IO if available
    const io = (globalThis as unknown as { __officeflowIo?: { to: (room: string) => { emit: (ev: string, data: unknown) => void } } }).__officeflowIo;
    if (io) {
      io.to(`user:${params.userId}`).emit("notification:new", notification);
    }

    return notification;
  } catch (err) {
    console.error("Failed to create notification:", err);
    return null;
  }
}

