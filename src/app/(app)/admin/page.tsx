"use client";

import React, { useEffect, useState } from "react";
import { Settings, Shield, CreditCard, Plug, Megaphone, Clock } from "lucide-react";
import { Card, CardContent, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { useAuth } from "@/components/layout/AuthContext";
import { useToast } from "@/components/ui/Toast";
import { ROLE_LABELS, getRolePermissions, Role } from "@/lib/rbac";

export default function AdminPage() {
  const { hasPerm } = useAuth();
  const { toast } = useToast();

  const [companyName, setCompanyName] = useState("");
  const [industry, setIndustry] = useState("");
  const [size, setSize] = useState("");
  const [plan, setPlan] = useState("PRO");
  const [annTitle, setAnnTitle] = useState("");
  const [annContent, setAnnContent] = useState("");
  const [attendanceMonitor, setAttendanceMonitor] = useState<
    {
      userId: string;
      employeeCode: string;
      fullName: string;
      department: string;
      availability: string;
      status: string;
      checkInAt: string | null;
      checkOutAt: string | null;
      breakMinutes: number;
      totalMinutes: number;
    }[]
  >([]);

  const loadAdmin = () => {
    fetch("/api/admin")
      .then((r) => r.json())
      .then((d) => {
        if (d.company) {
          setCompanyName(d.company.name || "");
          setIndustry(d.company.industry || "");
          setSize(d.company.size || "");
        }
        if (d.subscription) {
          setPlan(d.subscription.plan || "PRO");
        }
        if (d.attendanceMonitor) {
          setAttendanceMonitor(d.attendanceMonitor);
        }
      });
  };

  useEffect(() => {
    loadAdmin();
  }, []);

  const saveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ companyName, industry, size, plan }),
    });
    if (res.ok) {
      toast({ title: "Company settings saved" });
    } else {
      const err = await res.json();
      toast({ title: "Forbidden", description: err.error, type: "error" });
    }
  };

  const postAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: annTitle, content: annContent, priority: "IMPORTANT" }),
    });
    if (res.ok) {
      toast({ title: "Announcement published" });
      setAnnTitle("");
      setAnnContent("");
    }
  };

  const roles: Role[] = [
    "SUPER_ADMIN",
    "COMPANY_ADMIN",
    "MANAGER",
    "TEAM_LEADER",
    "EMPLOYEE",
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Administration</h1>
        <p className="text-sm text-[var(--of-text-secondary)]">
          Company settings, RBAC permissions, subscription plan, and integrations
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Company Settings & Subscription */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Settings className="h-4 w-4 text-[#6258E8]" />
              <h2 className="text-sm font-semibold">Company & Subscription</h2>
            </div>
          </CardHeader>
          <CardContent>
            <form onSubmit={saveSettings} className="space-y-3.5">
              <div>
                <label className="block text-xs font-medium mb-1">Company Name</label>
                <input
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  disabled={!hasPerm("company:manage")}
                  className="w-full h-9 px-3 rounded-xl border border-[var(--of-border)] bg-[var(--of-bg)] text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1">Industry</label>
                  <input
                    value={industry}
                    onChange={(e) => setIndustry(e.target.value)}
                    disabled={!hasPerm("company:manage")}
                    className="w-full h-9 px-3 rounded-xl border border-[var(--of-border)] bg-[var(--of-bg)] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Company Size</label>
                  <input
                    value={size}
                    onChange={(e) => setSize(e.target.value)}
                    disabled={!hasPerm("company:manage")}
                    className="w-full h-9 px-3 rounded-xl border border-[var(--of-border)] bg-[var(--of-bg)] text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1 flex items-center gap-1.5">
                  <CreditCard className="h-3.5 w-3.5" />
                  Subscription Plan
                </label>
                <select
                  value={plan}
                  onChange={(e) => setPlan(e.target.value)}
                  disabled={!hasPerm("subscription:manage")}
                  className="w-full h-9 px-3 rounded-xl border border-[var(--of-border)] bg-[var(--of-bg)] text-sm"
                >
                  <option value="FREE">Free (20 seats)</option>
                  <option value="PRO">Pro (100 seats)</option>
                  <option value="ENTERPRISE">Enterprise (1,000 seats)</option>
                </select>
              </div>
              {hasPerm("company:manage") && (
                <Button type="submit">Save Workspace Settings</Button>
              )}
            </form>
          </CardContent>
        </Card>

        {/* Publish Announcement */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Megaphone className="h-4 w-4 text-[#4F7DF3]" />
              <h2 className="text-sm font-semibold">Broadcast Announcement</h2>
            </div>
          </CardHeader>
          <CardContent>
            <form onSubmit={postAnnouncement} className="space-y-3">
              <div>
                <label className="block text-xs font-medium mb-1">Title</label>
                <input
                  required
                  value={annTitle}
                  onChange={(e) => setAnnTitle(e.target.value)}
                  placeholder="e.g. All-Hands Townhall Friday"
                  className="w-full h-9 px-3 rounded-xl border border-[var(--of-border)] bg-[var(--of-bg)] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Message</label>
                <textarea
                  required
                  rows={4}
                  value={annContent}
                  onChange={(e) => setAnnContent(e.target.value)}
                  className="w-full p-3 rounded-xl border border-[var(--of-border)] bg-[var(--of-bg)] text-sm"
                />
              </div>
              {hasPerm("announcements:create") ? (
                <Button type="submit">Publish Announcement</Button>
              ) : (
                <p className="text-xs text-[var(--of-text-secondary)]">
                  Only Managers and Admins can publish company-wide announcements.
                </p>
              )}
            </form>
          </CardContent>
        </Card>
      </div>

      {/* Attendance Monitoring */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-[#16A37A]" />
            <h2 className="text-sm font-semibold">
              Attendance Monitoring (Today)
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="success">
              {attendanceMonitor.filter((a) => a.checkInAt).length} Checked In
            </Badge>
            <Badge variant="default">
              {attendanceMonitor.filter((a) => !a.checkInAt).length} Pending
            </Badge>
            <Button size="sm" variant="outline" onClick={loadAdmin}>
              Refresh
            </Button>
          </div>
        </CardHeader>
        <CardContent className="p-0 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[var(--of-border)] text-[var(--of-text-secondary)]">
              <tr>
                <th className="p-3.5 font-medium">Employee</th>
                <th className="p-3.5 font-medium">Department</th>
                <th className="p-3.5 font-medium">Availability</th>
                <th className="p-3.5 font-medium">Attendance</th>
                <th className="p-3.5 font-medium">Check In</th>
                <th className="p-3.5 font-medium">Check Out</th>
                <th className="p-3.5 font-medium">Break</th>
                <th className="p-3.5 font-medium">Worked</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--of-border)]">
              {attendanceMonitor.map((row) => (
                <tr key={row.userId} className="hover:bg-[var(--of-surface-muted)]">
                  <td className="p-3.5 font-medium">
                    {row.fullName}{" "}
                    <span className="text-[var(--of-text-secondary)]">
                      ({row.employeeCode})
                    </span>
                  </td>
                  <td className="p-3.5">{row.department}</td>
                  <td className="p-3.5">
                    <Badge variant={row.availability === "ONLINE" ? "success" : "default"}>
                      {row.availability.replace("_", " ")}
                    </Badge>
                  </td>
                  <td className="p-3.5">
                    <Badge
                      variant={
                        row.status === "NOT_CHECKED_IN" ? "warning" : "success"
                      }
                    >
                      {row.status.replace(/_/g, " ")}
                    </Badge>
                  </td>
                  <td className="p-3.5">
                    {row.checkInAt
                      ? new Date(row.checkInAt).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })
                      : "—"}
                  </td>
                  <td className="p-3.5">
                    {row.checkOutAt
                      ? new Date(row.checkOutAt).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })
                      : "—"}
                  </td>
                  <td className="p-3.5">{row.breakMinutes}m</td>
                  <td className="p-3.5 font-semibold">
                    {row.totalMinutes > 0
                      ? `${Math.floor(row.totalMinutes / 60)}h ${row.totalMinutes % 60}m`
                      : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>

      {/* Roles & Permissions Matrix */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Shield className="h-4 w-4 text-[#6258E8]" />
            <h2 className="text-sm font-semibold">Role-Based Access Control (RBAC)</h2>
          </div>
        </CardHeader>
        <CardContent className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-4">
          {roles.map((r) => (
            <div
              key={r}
              className="rounded-xl border border-[var(--of-border)] p-3.5 space-y-2"
            >
              <div className="font-semibold text-xs text-[#6258E8]">
                {ROLE_LABELS[r]}
              </div>
              <div className="flex flex-wrap gap-1">
                {getRolePermissions(r).slice(0, 8).map((p) => (
                  <Badge key={p}>{p}</Badge>
                ))}
                {getRolePermissions(r).length > 8 && (
                  <Badge variant="primary">
                    +{getRolePermissions(r).length - 8} more
                  </Badge>
                )}
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Integrations Status */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Plug className="h-4 w-4 text-[#16A37A]" />
            <h2 className="text-sm font-semibold">Integrations & Environment</h2>
          </div>
        </CardHeader>
        <CardContent className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          <div className="rounded-xl border border-[var(--of-border)] p-3.5">
            <div className="font-semibold">Real-Time Socket.IO & WebRTC</div>
            <p className="text-[var(--of-text-secondary)] mt-1">
              Active on unified HTTP server (/api/socket).
            </p>
          </div>
          <div className="rounded-xl border border-[var(--of-border)] p-3.5">
            <div className="font-semibold">Object Storage</div>
            <p className="text-[var(--of-text-secondary)] mt-1">
              Local disk storage active (./uploads); S3-ready via env vars.
            </p>
          </div>
          <div className="rounded-xl border border-[var(--of-border)] p-3.5">
            <div className="font-semibold">AI Office Assistant</div>
            <p className="text-[var(--of-text-secondary)] mt-1">
              Supports GEMINI_API_KEY or OPENAI_API_KEY in .env.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

