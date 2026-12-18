import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const existing = await prisma.company.findUnique({
    where: { slug: "k8native" },
  });

  if (existing) {
    console.log("Clean workspace already initialized.");
    return;
  }

  const passwordHash = await bcrypt.hash("Password123!", 10);

  const company = await prisma.company.create({
    data: {
      name: "K8Native Innovations Private Limited",
      slug: "k8native",
      logoUrl: "/k8native-logo.jpg",
      industry: "Technology",
      workspaces: {
        create: {
          name: "K8Native HQ",
          slug: "k8native-hq",
          description: "Primary company workspace",
          isDefault: true,
        },
      },
      subscription: {
        create: {
          plan: "PRO",
          status: "ACTIVE",
          maxSeats: 100,
          storageGb: 100,
          currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        },
      },
    },
  });

  const admin = await prisma.user.create({
    data: {
      companyId: company.id,
      employeeCode: "K8N-001",
      email: "admin@k8native.io",
      passwordHash,
      fullName: "Admin",
      designation: "Workspace Administrator",
      role: "COMPANY_ADMIN",
      availability: "ONLINE",
    },
  });

  await prisma.channel.create({
    data: {
      companyId: company.id,
      name: "general",
      description: "Company-wide channel",
      type: "PUBLIC",
      members: {
        create: { userId: admin.id, role: "ADMIN" },
      },
    },
  });

  console.log("Initialized clean K8Native workspace with Admin user (admin@k8native.io).");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
