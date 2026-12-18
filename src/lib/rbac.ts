export type Role =
  | "SUPER_ADMIN"
  | "COMPANY_ADMIN"
  | "MANAGER"
  | "TEAM_LEADER"
  | "EMPLOYEE";

export type Permission =
  | "workspace:read"
  | "workspace:manage"
  | "company:manage"
  | "subscription:manage"
  | "roles:manage"
  | "employees:read"
  | "employees:invite"
  | "employees:manage"
  | "departments:manage"
  | "projects:read"
  | "projects:create"
  | "projects:manage"
  | "tasks:read"
  | "tasks:create"
  | "tasks:assign"
  | "tasks:manage_all"
  | "meetings:create"
  | "files:upload"
  | "files:manage"
  | "attendance:read_team"
  | "attendance:approve"
  | "analytics:read"
  | "analytics:export"
  | "audit:read"
  | "announcements:create";

const ROLE_PERMISSIONS: Record<Role, Permission[]> = {
  SUPER_ADMIN: [
    "workspace:read",
    "workspace:manage",
    "company:manage",
    "subscription:manage",
    "roles:manage",
    "employees:read",
    "employees:invite",
    "employees:manage",
    "departments:manage",
    "projects:read",
    "projects:create",
    "projects:manage",
    "tasks:read",
    "tasks:create",
    "tasks:assign",
    "tasks:manage_all",
    "meetings:create",
    "files:upload",
    "files:manage",
    "attendance:read_team",
    "attendance:approve",
    "analytics:read",
    "analytics:export",
    "audit:read",
    "announcements:create",
  ],
  COMPANY_ADMIN: [
    "workspace:read",
    "workspace:manage",
    "company:manage",
    "subscription:manage",
    "roles:manage",
    "employees:read",
    "employees:invite",
    "employees:manage",
    "departments:manage",
    "projects:read",
    "projects:create",
    "projects:manage",
    "tasks:read",
    "tasks:create",
    "tasks:assign",
    "tasks:manage_all",
    "meetings:create",
    "files:upload",
    "files:manage",
    "attendance:read_team",
    "attendance:approve",
    "analytics:read",
    "analytics:export",
    "audit:read",
    "announcements:create",
  ],
  MANAGER: [
    "workspace:read",
    "employees:read",
    "employees:invite",
    "projects:read",
    "projects:create",
    "projects:manage",
    "tasks:read",
    "tasks:create",
    "tasks:assign",
    "tasks:manage_all",
    "meetings:create",
    "files:upload",
    "files:manage",
    "attendance:read_team",
    "attendance:approve",
    "analytics:read",
    "analytics:export",
    "announcements:create",
  ],
  TEAM_LEADER: [
    "workspace:read",
    "employees:read",
    "projects:read",
    "projects:create",
    "tasks:read",
    "tasks:create",
    "tasks:assign",
    "meetings:create",
    "files:upload",
    "attendance:read_team",
    "analytics:read",
  ],
  EMPLOYEE: [
    "workspace:read",
    "employees:read",
    "projects:read",
    "tasks:read",
    "tasks:create",
    "meetings:create",
    "files:upload",
  ],
};

export function hasPermission(role: string, permission: Permission): boolean {
  const perms = ROLE_PERMISSIONS[role as Role];
  if (!perms) return false;
  return perms.includes(permission);
}

export function getRolePermissions(role: string): Permission[] {
  return ROLE_PERMISSIONS[role as Role] ?? [];
}

export const ROLE_LABELS: Record<Role, string> = {
  SUPER_ADMIN: "Super Admin",
  COMPANY_ADMIN: "Company Admin",
  MANAGER: "Manager",
  TEAM_LEADER: "Team Leader",
  EMPLOYEE: "Employee",
};

