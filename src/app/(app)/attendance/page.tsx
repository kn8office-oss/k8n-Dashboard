"use client";

import React, { useEffect, useState } from "react";
import { LogIn, LogOut, Coffee, CalendarPlus, ShieldCheck } from "lucide-react";
import { Card, CardContent, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Modal } from "@/components/ui/Modal";
import { useAuth } from "@/components/layout/AuthContext";
import { useToast } from "@/components/ui/Toast";

export default function AttendancePage() {
  const { hasPerm } = useAuth();
  const { toast } = useToast();
  const [todayRecord, setTodayRecord] = useState<{
    checkInAt?: string;
    checkOutAt?: string;
    breakMinutes: number;
    totalMinutes: number;
    status: string;
  } | null>(null);
  const [records, setRecords] = useState<
    {
      id: string;
      date: string;
      checkInAt?: string;
      checkOutAt?: string;
      breakMinutes: number;
      totalMinutes: number;
      status: string;
      user: { fullName: string };
    }[]
  >([]);
  const [leaves, setLeaves] = useState<
    {
      id: string;
      type: string;
      startDate: string;
      endDate: string;
      reason: string;
      status: string;
      user: { fullName: string };
    }[]
  >([]);
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [leaveForm, setLeaveForm] = useState({
    type: "ANNUAL",
    startDate: "",
    endDate: "",
    reason: "",
  });

  const load = async () => {
    const res = await fetch("/api/attendance");
    if (res.ok) {
      const d = await res.json();
      setTodayRecord(d.todayRecord);
      setRecords(d.records || []);
      setLeaves(d.leaveRequests || []);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const doAction = async (action: string, extra?: Record<string, unknown>) => {
    const res = await fetch("/api/attendance", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, ...extra }),
    });
    const d = await res.json();
    if (res.ok) {
      toast({ title: "Updated", description: `Action ${action.replace("_", " ")} recorded.` });
      load();
    } else {
      toast({ title: "Notice", description: d.error, type: "error" });
    }
  };

  const handleLeave = async (e: React.FormEvent) => {
    e.preventDefault();
    await doAction("REQUEST_LEAVE", leaveForm);
    setLeaveOpen(false);
  };

  const approveLeave = async (leaveId: string, status: "APPROVED" | "REJECTED") => {
    const res = await fetch("/api/attendance", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ leaveId, status }),
    });
    if (res.ok) {
      toast({ title: `Leave ${status.toLowerCase()}` });
      load();
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Attendance & Leave</h1>
          <p className="text-sm text-[var(--of-text-secondary)]">
            Transparent check-in/out, break tracking, and leave approvals
          </p>
        </div>
        <Button variant="outline" onClick={() => setLeaveOpen(true)}>
          <CalendarPlus className="h-4 w-4" />
          Request Leave
        </Button>
      </div>

      {/* Transparency Notice */}
      <div className="rounded-2xl border border-[#16A37A]/30 bg-[#16A37A]/5 p-3.5 flex items-center gap-3 text-xs text-[var(--of-text)]">
        <ShieldCheck className="h-5 w-5 text-[#16A37A] shrink-0" />
        <span>
          <strong>Privacy & Transparency:</strong> OfficeFlow only records voluntary check-in,
          check-out, break durations, and submitted timesheets. No covert screenshots,
          keylogging, or background surveillance is ever performed.
        </span>
      </div>

      {/* Today's Controls */}
      <Card>
        <CardContent className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="text-sm font-semibold">Today&apos;s Shift</div>
            <div className="text-xs text-[var(--of-text-secondary)] mt-1">
              {todayRecord?.checkInAt
                ? `Checked in at ${new Date(todayRecord.checkInAt).toLocaleTimeString()}`
                : "Not checked in yet"}{" "}
              {todayRecord?.checkOutAt &&
                `• Checked out at ${new Date(todayRecord.checkOutAt).toLocaleTimeString()}`}{" "}
              {todayRecord && `• Break: ${todayRecord.breakMinutes}m`}
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              onClick={() => doAction("CHECK_IN")}
              disabled={Boolean(todayRecord?.checkInAt)}
            >
              <LogIn className="h-4 w-4" />
              Check In
            </Button>
            <Button
              variant="outline"
              onClick={() => doAction("ADD_BREAK", { minutes: 15 })}
              disabled={!todayRecord?.checkInAt || Boolean(todayRecord?.checkOutAt)}
            >
              <Coffee className="h-4 w-4" />
              +15m Break
            </Button>
            <Button
              variant="danger"
              onClick={() => doAction("CHECK_OUT")}
              disabled={!todayRecord?.checkInAt || Boolean(todayRecord?.checkOutAt)}
            >
              <LogOut className="h-4 w-4" />
              Check Out
            </Button>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <h2 className="text-sm font-semibold">Attendance History</h2>
          </CardHeader>
          <CardContent className="divide-y divide-[var(--of-border)]">
            {records.map((r) => (
              <div key={r.id} className="py-3 flex items-center justify-between text-xs">
                <div>
                  <div className="font-semibold">
                    {r.user.fullName} • {r.date}
                  </div>
                  <div className="text-[var(--of-text-secondary)]">
                    In:{" "}
                    {r.checkInAt ? new Date(r.checkInAt).toLocaleTimeString() : "—"} | Out:{" "}
                    {r.checkOutAt ? new Date(r.checkOutAt).toLocaleTimeString() : "—"} |
                    Break: {r.breakMinutes}m
                  </div>
                </div>
                <Badge variant="success">{r.status}</Badge>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <h2 className="text-sm font-semibold">Leave Requests</h2>
          </CardHeader>
          <CardContent className="divide-y divide-[var(--of-border)]">
            {leaves.map((l) => (
              <div key={l.id} className="py-3 flex items-center justify-between gap-3 text-xs">
                <div>
                  <div className="font-semibold">
                    {l.user.fullName} ({l.type})
                  </div>
                  <div className="text-[var(--of-text-secondary)]">
                    {l.startDate} → {l.endDate} • {l.reason}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Badge
                    variant={
                      l.status === "APPROVED"
                        ? "success"
                        : l.status === "REJECTED"
                        ? "danger"
                        : "warning"
                    }
                  >
                    {l.status}
                  </Badge>
                  {l.status === "PENDING" && hasPerm("attendance:approve") && (
                    <>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => approveLeave(l.id, "APPROVED")}
                      >
                        Approve
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => approveLeave(l.id, "REJECTED")}
                      >
                        Reject
                      </Button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <Modal open={leaveOpen} onClose={() => setLeaveOpen(false)} title="Request Leave">
        <form onSubmit={handleLeave} className="space-y-3">
          <div>
            <label className="block text-xs font-medium mb-1">Leave Type</label>
            <select
              value={leaveForm.type}
              onChange={(e) => setLeaveForm({ ...leaveForm, type: e.target.value })}
              className="w-full h-9 px-3 rounded-xl border border-[var(--of-border)] bg-[var(--of-bg)] text-sm"
            >
              <option value="ANNUAL">Annual Leave</option>
              <option value="SICK">Sick Leave</option>
              <option value="PERSONAL">Personal</option>
              <option value="REMOTE">Remote Work</option>
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Start Date</label>
              <input
                type="date"
                required
                value={leaveForm.startDate}
                onChange={(e) => setLeaveForm({ ...leaveForm, startDate: e.target.value })}
                className="w-full h-9 px-3 rounded-xl border border-[var(--of-border)] bg-[var(--of-bg)] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">End Date</label>
              <input
                type="date"
                required
                value={leaveForm.endDate}
                onChange={(e) => setLeaveForm({ ...leaveForm, endDate: e.target.value })}
                className="w-full h-9 px-3 rounded-xl border border-[var(--of-border)] bg-[var(--of-bg)] text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Reason</label>
            <textarea
              required
              rows={2}
              value={leaveForm.reason}
              onChange={(e) => setLeaveForm({ ...leaveForm, reason: e.target.value })}
              className="w-full p-3 rounded-xl border border-[var(--of-border)] bg-[var(--of-bg)] text-sm"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setLeaveOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Submit Request</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

