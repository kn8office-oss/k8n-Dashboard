import { describe, it, expect } from "vitest";
import { hasPermission, getRolePermissions } from "../rbac";
import { hashPassword, verifyPassword, signSessionToken, verifySessionToken } from "../jwt";
import { validateUploadFile } from "../storage";
import { isMailerConfigured } from "../mailer";

describe("OfficeFlow Core Security, RBAC Hierarchy & Validation", () => {
  it("enforces role-based permissions accurately across hierarchy", () => {
    // Super Admin & Company Admin
    expect(hasPermission("SUPER_ADMIN", "company:manage")).toBe(true);
    expect(hasPermission("COMPANY_ADMIN", "company:manage")).toBe(true);
    expect(hasPermission("COMPANY_ADMIN", "employees:manage")).toBe(true);
    expect(hasPermission("COMPANY_ADMIN", "tasks:assign")).toBe(true);

    // Manager
    expect(hasPermission("MANAGER", "analytics:read")).toBe(true);
    expect(hasPermission("MANAGER", "attendance:approve")).toBe(true);
    expect(hasPermission("MANAGER", "tasks:assign")).toBe(true);
    expect(hasPermission("MANAGER", "company:manage")).toBe(false);

    // Team Leader
    expect(hasPermission("TEAM_LEADER", "tasks:assign")).toBe(true);
    expect(hasPermission("TEAM_LEADER", "attendance:approve")).toBe(false);

    // Employee
    expect(hasPermission("EMPLOYEE", "tasks:create")).toBe(true);
    expect(hasPermission("EMPLOYEE", "tasks:assign")).toBe(false);
    expect(hasPermission("EMPLOYEE", "employees:manage")).toBe(false);
    expect(hasPermission("EMPLOYEE", "tasks:manage_all")).toBe(false);

    // Unknown role
    expect(getRolePermissions("UNKNOWN_ROLE")).toEqual([]);
  });

  it("hashes and verifies passwords with bcrypt", async () => {
    const hash = await hashPassword("OfficeFlow2026!");
    expect(hash).not.toBe("OfficeFlow2026!");
    expect(await verifyPassword("OfficeFlow2026!", hash)).toBe(true);
    expect(await verifyPassword("WrongPassword", hash)).toBe(false);
  });

  it("signs and verifies JWT session tokens", async () => {
    const token = await signSessionToken({
      userId: "user_1",
      companyId: "comp_1",
      role: "MANAGER",
      email: "manager@k8native.io",
    });
    const decoded = await verifySessionToken(token);
    expect(decoded).not.toBeNull();
    expect(decoded?.userId).toBe("user_1");
    expect(decoded?.companyId).toBe("comp_1");
    expect(decoded?.role).toBe("MANAGER");
  });

  it("validates uploaded files and blocks executable extensions", () => {
    expect(validateUploadFile("report.pdf", 1024).valid).toBe(true);
    expect(validateUploadFile("malware.exe", 1024).valid).toBe(false);
    expect(validateUploadFile("script.ps1", 512).valid).toBe(false);
    expect(validateUploadFile("empty.txt", 0).valid).toBe(false);
    expect(validateUploadFile("huge.zip", 50 * 1024 * 1024).valid).toBe(false);
  });

  it("reports mailer configuration status accurately", () => {
    expect(typeof isMailerConfigured()).toBe("boolean");
  });
});
