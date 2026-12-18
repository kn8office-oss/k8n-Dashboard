"use client";

import React, { useEffect, useState } from "react";
import { Plus, Mail, Phone, MapPin, Search, KeyRound, Copy, Trash2, Eye, EyeOff } from "lucide-react";
import { Card, CardContent } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Avatar } from "@/components/ui/Avatar";
import { Modal } from "@/components/ui/Modal";
import { useAuth } from "@/components/layout/AuthContext";
import { useToast } from "@/components/ui/Toast";
import { getSocket } from "@/lib/socket-client";

interface EmployeeItem {
  id: string;
  employeeCode: string;
  fullName: string;
  email: string;
  role: string;
  designation: string;
  availability: string;
  accountStatus: string;
  phone?: string | null;
  location?: string | null;
  visiblePassword?: string | null;
  department?: { id: string; name: string; color: string } | null;
}

function buildCompanyEmail(fullName: string, designation: string, companySlug: string) {
  const slugify = (s: string) =>
    s
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, ".")
      .replace(/^\.+|\.+$/g, "");
  const namePart = slugify(fullName.trim().split(" ")[0] || "member");
  const desigPart = slugify(designation.trim() || "team");
  const domain = `${(companySlug || "company").replace(/[^a-z0-9-]/g, "")}.io`;
  return `${namePart}.${desigPart}@${domain}`;
}

export default function TeamPage() {
  const { user, hasPerm } = useAuth();
  const { toast } = useToast();
  const [users, setUsers] = useState<EmployeeItem[]>([]);
  const [departments, setDepartments] = useState<{ id: string; name: string }[]>([]);
  const [q, setQ] = useState("");
  const [inviteOpen, setInviteOpen] = useState(false);
  const [emailEditedManually, setEmailEditedManually] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showCurrentPass, setShowCurrentPass] = useState(false);
  const [revealedCardIds, setRevealedCardIds] = useState<Record<string, boolean>>({});

  const [editTarget, setEditTarget] = useState<EmployeeItem | null>(null);
  const [editForm, setEditForm] = useState({
    fullName: "",
    email: "",
    designation: "",
    departmentId: "",
    phone: "",
    location: "",
    password: "",
  });

  const [form, setForm] = useState({
    fullName: "",
    email: "",
    password: "Password123!",
    designation: "",
    role: "EMPLOYEE",
    departmentId: "",
    phone: "",
    location: "",
  });

  const load = async () => {
    const [uRes, dRes] = await Promise.all([
      fetch(`/api/users?q=${encodeURIComponent(q)}`),
      fetch("/api/departments"),
    ]);
    if (uRes.ok) setUsers((await uRes.json()).users || []);
    if (dRes.ok) setDepartments((await dRes.json()).departments || []);
  };

  useEffect(() => {
    load();
  }, [q]);

  useEffect(() => {
    const socket = getSocket();
    const onPresence = (data: { userId: string; availability: string }) => {
      setUsers((prev) =>
        prev.map((u) =>
          u.id === data.userId ? { ...u, availability: data.availability } : u
        )
      );
    };
    socket.on("presence:changed", onPresence);
    return () => {
      socket.off("presence:changed", onPresence);
    };
  }, []);

  const companySlug = user?.company.slug || "k8native";

  const handleNameOrDesigChange = (nextName: string, nextDesig: string) => {
    setForm((prev) => ({
      ...prev,
      fullName: nextName,
      designation: nextDesig,
      email: emailEditedManually
        ? prev.email
        : buildCompanyEmail(nextName, nextDesig, companySlug),
    }));
  };

  const inviteEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      const res = await fetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          designation: form.designation || "Team Member",
          departmentId: form.departmentId || null,
          phone: form.phone || null,
          location: form.location || null,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        toast({
          title: "Employee created",
          description: `Login: ${data.user.email} | Password: ${form.password}`,
        });
        setUsers((prev) => [...prev, { ...data.user, visiblePassword: form.password }]);
        setInviteOpen(false);
        setEmailEditedManually(false);
        setForm({
          fullName: "",
          email: "",
          password: "Password123!",
          designation: "",
          role: "EMPLOYEE",
          departmentId: "",
          phone: "",
          location: "",
        });
      } else {
        toast({ title: "Error", description: data.error, type: "error" });
      }
    } finally {
      setSaving(false);
    }
  };

  const updateRole = async (id: string, role: string) => {
    setUsers((prev) => prev.map((u) => (u.id === id ? { ...u, role } : u)));
    const res = await fetch(`/api/users/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role }),
    });
    if (res.ok) {
      toast({ title: "Role updated" });
    } else {
      load();
    }
  };

  const openEditModal = (u: EmployeeItem) => {
    setEditTarget(u);
    setShowCurrentPass(false);
    setEditForm({
      fullName: u.fullName,
      email: u.email,
      designation: u.designation || "",
      departmentId: u.department?.id || "",
      phone: u.phone || "",
      location: u.location || "",
      password: "",
    });
  };

  const handleSaveDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTarget || saving) return;

    const trimmedPass = editForm.password.trim();
    if (trimmedPass.length > 0 && trimmedPass.length < 6) {
      toast({
        title: "Password too short",
        description: "Password must be at least 6 characters.",
        type: "error",
      });
      return;
    }

    setSaving(true);
    try {
      const payload: Record<string, unknown> = {
        fullName: editForm.fullName,
        email: editForm.email,
        designation: editForm.designation || "Team Member",
        departmentId: editForm.departmentId || null,
        phone: editForm.phone || null,
        location: editForm.location || null,
      };
      if (trimmedPass.length >= 6) {
        payload.password = trimmedPass;
      }

      const res = await fetch(`/api/users/${editTarget.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (res.ok) {
        setUsers((prev) =>
          prev.map((u) => (u.id === editTarget.id ? { ...u, ...data.user } : u))
        );
        toast({
          title: "Teammate updated",
          description: trimmedPass
            ? `New password saved for ${editTarget.fullName}`
            : `Details saved for ${editTarget.fullName}`,
        });
        setEditTarget(null);
      } else {
        toast({ title: "Error", description: data.error, type: "error" });
      }
    } finally {
      setSaving(false);
    }
  };

  const removeEmployee = async (u: EmployeeItem) => {
    if (!window.confirm(`Remove ${u.fullName} (${u.email}) from the workspace?`)) {
      return;
    }
    setUsers((prev) => prev.filter((item) => item.id !== u.id));
    const res = await fetch(`/api/users/${u.id}`, { method: "DELETE" });
    if (res.ok) {
      toast({ title: "Employee removed", description: `${u.fullName} has been deactivated.` });
    } else {
      const err = await res.json();
      toast({ title: "Error", description: err.error, type: "error" });
      load();
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Team & Contact Info</h1>
          <p className="text-sm text-[var(--of-text-secondary)]">
            Manage teammate contact details, auto-generated company emails, and login passwords
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative w-60">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[var(--of-text-secondary)]" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search teammates..."
              className="w-full h-9 pl-8 pr-3 rounded-xl border border-[var(--of-border)] bg-[var(--of-surface)] text-xs"
            />
          </div>
          {hasPerm("employees:invite") && (
            <Button
              onClick={() => {
                setEmailEditedManually(false);
                setInviteOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
              Add Employee
            </Button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {users.map((u) => (
          <Card key={u.id}>
            <CardContent className="space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <Avatar name={u.fullName} availability={u.availability} size="lg" />
                  <div className="min-w-0">
                    <div className="text-sm font-semibold truncate">{u.fullName}</div>
                    <div className="text-xs text-[var(--of-text-secondary)] truncate">
                      {u.designation}
                    </div>
                    <div className="text-[11px] text-[#6258E8] font-medium mt-0.5">
                      {u.employeeCode} • {u.department?.name || "General"}
                    </div>
                  </div>
                </div>
                <div className="flex flex-col items-end gap-1">
                  <Badge variant="primary">{u.role.replace("_", " ")}</Badge>
                  <Badge
                    variant={
                      u.availability === "ONLINE"
                        ? "success"
                        : u.availability === "IN_MEETING"
                        ? "primary"
                        : u.availability === "BUSY"
                        ? "danger"
                        : u.availability === "AWAY"
                        ? "warning"
                        : "default"
                    }
                  >
                    {u.availability === "IN_MEETING"
                      ? "In a Meeting"
                      : u.availability.charAt(0) + u.availability.slice(1).toLowerCase()}
                  </Badge>
                </div>
              </div>

              <div className="space-y-1.5 text-xs text-[var(--of-text-secondary)] pt-2 border-t border-[var(--of-border)]">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 truncate">
                    <Mail className="h-3.5 w-3.5 shrink-0 text-[#6258E8]" />
                    <span className="truncate">{u.email}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(u.email);
                      toast({ title: "Email copied", description: u.email });
                    }}
                    title="Copy login email"
                    className="p-1 rounded hover:bg-[var(--of-surface-muted)]"
                  >
                    <Copy className="h-3 w-3" />
                  </button>
                </div>
                <div className="flex items-center gap-2">
                  <Phone className="h-3.5 w-3.5 shrink-0" />
                  <span>{u.phone || "Phone not added"}</span>
                </div>
                <div className="flex items-center gap-2">
                  <MapPin className="h-3.5 w-3.5 shrink-0" />
                  <span>{u.location || "Location not added"}</span>
                </div>
                {hasPerm("employees:manage") && (
                  <div className="flex items-center justify-between gap-2 pt-0.5">
                    <span className="flex items-center gap-2">
                      <KeyRound className="h-3.5 w-3.5 shrink-0 text-[#6258E8]" />
                      <span className="font-mono">
                        {u.visiblePassword
                          ? revealedCardIds[u.id]
                            ? u.visiblePassword
                            : "••••••••"
                          : "Not recorded"}
                      </span>
                    </span>
                    {u.visiblePassword && (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            setRevealedCardIds((prev) => ({
                              ...prev,
                              [u.id]: !prev[u.id],
                            }))
                          }
                          title={revealedCardIds[u.id] ? "Hide password" : "Show password"}
                          className="p-1 rounded hover:bg-[var(--of-surface-muted)]"
                        >
                          {revealedCardIds[u.id] ? (
                            <EyeOff className="h-3 w-3" />
                          ) : (
                            <Eye className="h-3 w-3" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard.writeText(u.visiblePassword!);
                            toast({ title: "Password copied" });
                          }}
                          title="Copy password"
                          className="p-1 rounded hover:bg-[var(--of-surface-muted)]"
                        >
                          <Copy className="h-3 w-3" />
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {hasPerm("employees:manage") && (
                <div className="pt-2 flex items-center justify-between gap-2 text-xs">
                  <select
                    value={u.role}
                    onChange={(e) => updateRole(u.id, e.target.value)}
                    className="h-7 rounded-lg border border-[var(--of-border)] bg-[var(--of-bg)] px-2 text-xs"
                  >
                    <option value="COMPANY_ADMIN">Company Admin</option>
                    <option value="MANAGER">Manager</option>
                    <option value="TEAM_LEADER">Team Leader</option>
                    <option value="EMPLOYEE">Employee</option>
                  </select>
                  <div className="flex items-center gap-1.5">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => openEditModal(u)}
                    >
                      <KeyRound className="h-3.5 w-3.5" />
                      Edit
                    </Button>
                    {u.id !== user?.id && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => removeEmployee(u)}
                        title="Remove employee"
                      >
                        <Trash2 className="h-3.5 w-3.5 text-[#E85D75]" />
                      </Button>
                    )}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Add Employee Modal */}
      <Modal
        open={inviteOpen}
        onClose={() => setInviteOpen(false)}
        title="Add Employee"
        description="Company email auto-generates from name & designation. Phone and location are optional."
      >
        <form onSubmit={inviteEmployee} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Full Name *</label>
              <input
                required
                value={form.fullName}
                onChange={(e) => handleNameOrDesigChange(e.target.value, form.designation)}
                placeholder="e.g. Rohan Verma"
                className="w-full h-9 px-3 rounded-xl border border-[var(--of-border)] bg-[var(--of-bg)] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Designation (optional)</label>
              <input
                value={form.designation}
                onChange={(e) => handleNameOrDesigChange(form.fullName, e.target.value)}
                placeholder="e.g. Developer"
                className="w-full h-9 px-3 rounded-xl border border-[var(--of-border)] bg-[var(--of-bg)] text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium mb-1">
              Auto-Generated Company Email (editable)
            </label>
            <input
              type="email"
              value={form.email}
              onChange={(e) => {
                setEmailEditedManually(true);
                setForm({ ...form, email: e.target.value });
              }}
              placeholder={`name.designation@${companySlug}.io`}
              className="w-full h-9 px-3 rounded-xl border border-[var(--of-border)] bg-[var(--of-bg)] text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium mb-1">
              Login Password * (min 6 characters)
            </label>
            <input
              type="text"
              required
              minLength={6}
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              className="w-full h-9 px-3 rounded-xl border border-[var(--of-border)] bg-[var(--of-bg)] text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Role</label>
              <select
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value })}
                className="w-full h-9 px-3 rounded-xl border border-[var(--of-border)] bg-[var(--of-bg)] text-sm"
              >
                <option value="EMPLOYEE">Employee</option>
                <option value="TEAM_LEADER">Team Leader</option>
                <option value="MANAGER">Manager</option>
                <option value="COMPANY_ADMIN">Company Admin</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Department (optional)</label>
              <select
                value={form.departmentId}
                onChange={(e) => setForm({ ...form, departmentId: e.target.value })}
                className="w-full h-9 px-3 rounded-xl border border-[var(--of-border)] bg-[var(--of-bg)] text-sm"
              >
                <option value="">General</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Phone (optional)</label>
              <input
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="+91 98..."
                className="w-full h-9 px-3 rounded-xl border border-[var(--of-border)] bg-[var(--of-bg)] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Location (optional)</label>
              <input
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                placeholder="Bengaluru"
                className="w-full h-9 px-3 rounded-xl border border-[var(--of-border)] bg-[var(--of-bg)] text-sm"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setInviteOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Creating..." : "Add Member"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Edit Teammate Contact Info & Password Modal */}
      <Modal
        open={!!editTarget}
        onClose={() => setEditTarget(null)}
        title={`Teammate Details: ${editTarget?.fullName || ""}`}
        description={`Login Email: ${editTarget?.email || ""}`}
      >
        <form onSubmit={handleSaveDetails} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Full Name</label>
              <input
                required
                value={editForm.fullName}
                onChange={(e) => setEditForm({ ...editForm, fullName: e.target.value })}
                className="w-full h-9 px-3 rounded-xl border border-[var(--of-border)] bg-[var(--of-bg)] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Designation (optional)</label>
              <input
                value={editForm.designation}
                onChange={(e) => setEditForm({ ...editForm, designation: e.target.value })}
                className="w-full h-9 px-3 rounded-xl border border-[var(--of-border)] bg-[var(--of-bg)] text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium mb-1">Login Email</label>
            <input
              type="email"
              required
              value={editForm.email}
              onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
              className="w-full h-9 px-3 rounded-xl border border-[var(--of-border)] bg-[var(--of-bg)] text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium mb-1">Department (optional)</label>
            <select
              value={editForm.departmentId}
              onChange={(e) => setEditForm({ ...editForm, departmentId: e.target.value })}
              className="w-full h-9 px-3 rounded-xl border border-[var(--of-border)] bg-[var(--of-bg)] text-sm"
            >
              <option value="">General</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Phone (optional)</label>
              <input
                value={editForm.phone}
                onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                placeholder="+91 98..."
                className="w-full h-9 px-3 rounded-xl border border-[var(--of-border)] bg-[var(--of-bg)] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Location (optional)</label>
              <input
                value={editForm.location}
                onChange={(e) => setEditForm({ ...editForm, location: e.target.value })}
                placeholder="Bengaluru"
                className="w-full h-9 px-3 rounded-xl border border-[var(--of-border)] bg-[var(--of-bg)] text-sm"
              />
            </div>
          </div>

          <div className="pt-2 border-t border-[var(--of-border)] space-y-2.5">
            {editTarget?.visiblePassword && (
              <div className="rounded-xl bg-[var(--of-surface-muted)] px-3 py-2 flex items-center justify-between text-xs">
                <div>
                  <span className="text-[var(--of-text-secondary)]">Current Password: </span>
                  <span className="font-mono font-semibold">
                    {showCurrentPass ? editTarget.visiblePassword : "••••••••"}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setShowCurrentPass(!showCurrentPass)}
                    className="p-1 rounded hover:bg-[var(--of-surface)]"
                    title={showCurrentPass ? "Hide" : "Show"}
                  >
                    {showCurrentPass ? (
                      <EyeOff className="h-3.5 w-3.5" />
                    ) : (
                      <Eye className="h-3.5 w-3.5" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(editTarget.visiblePassword!);
                      toast({ title: "Password copied" });
                    }}
                    className="p-1 rounded hover:bg-[var(--of-surface)]"
                    title="Copy password"
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )}
            <div>
              <label className="block text-xs font-medium mb-1">
                Set New Password (leave blank to keep current password)
              </label>
              <input
                type="text"
                value={editForm.password}
                onChange={(e) => setEditForm({ ...editForm, password: e.target.value })}
                placeholder="Enter new password (min 6 chars)"
                className="w-full h-9 px-3 rounded-xl border border-[var(--of-border)] bg-[var(--of-bg)] text-sm"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setEditTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Saving..." : "Save Changes"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
