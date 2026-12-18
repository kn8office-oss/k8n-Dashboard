"use client";

import React, { useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { Card, CardContent } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";

export default function TimesheetsPage() {
  const { toast } = useToast();
  const [timesheets, setTimesheets] = useState<
    {
      id: string;
      projectName: string;
      taskTitle: string;
      date: string;
      hours: number;
      status: string;
      user: { fullName: string };
    }[]
  >([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    projectName: "",
    taskTitle: "",
    date: new Date().toISOString().slice(0, 10),
    hours: "2",
    description: "",
  });

  const load = async () => {
    const res = await fetch("/api/attendance");
    if (res.ok) setTimesheets((await res.json()).timesheets || []);
  };

  useEffect(() => {
    load();
  }, []);

  const submitEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/attendance", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "LOG_TIMESHEET",
        ...form,
        hours: Number(form.hours),
      }),
    });
    if (res.ok) {
      toast({ title: "Timesheet entry logged" });
      setOpen(false);
      load();
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Timesheets</h1>
          <p className="text-sm text-[var(--of-text-secondary)]">
            Log and review project hours
          </p>
        </div>
        <Button onClick={() => setOpen(true)}>
          <Plus className="h-4 w-4" />
          Log Time
        </Button>
      </div>

      <Card>
        <CardContent className="p-0 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[var(--of-border)] text-xs text-[var(--of-text-secondary)]">
              <tr>
                <th className="p-3.5 font-medium">Employee</th>
                <th className="p-3.5 font-medium">Project</th>
                <th className="p-3.5 font-medium">Task</th>
                <th className="p-3.5 font-medium">Date</th>
                <th className="p-3.5 font-medium">Hours</th>
                <th className="p-3.5 font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--of-border)]">
              {timesheets.map((ts) => (
                <tr key={ts.id}>
                  <td className="p-3.5 font-medium">{ts.user.fullName}</td>
                  <td className="p-3.5 text-xs">{ts.projectName}</td>
                  <td className="p-3.5 text-xs text-[var(--of-text-secondary)]">
                    {ts.taskTitle}
                  </td>
                  <td className="p-3.5 text-xs">{ts.date}</td>
                  <td className="p-3.5 font-semibold">{ts.hours}h</td>
                  <td className="p-3.5">
                    <Badge variant="primary">{ts.status}</Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>

      <Modal open={open} onClose={() => setOpen(false)} title="Log Timesheet Entry">
        <form onSubmit={submitEntry} className="space-y-3">
          <div>
            <label className="block text-xs font-medium mb-1">Project Name</label>
            <input
              required
              value={form.projectName}
              onChange={(e) => setForm({ ...form, projectName: e.target.value })}
              className="w-full h-9 px-3 rounded-xl border border-[var(--of-border)] bg-[var(--of-bg)] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Task Title</label>
            <input
              required
              value={form.taskTitle}
              onChange={(e) => setForm({ ...form, taskTitle: e.target.value })}
              className="w-full h-9 px-3 rounded-xl border border-[var(--of-border)] bg-[var(--of-bg)] text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Date</label>
              <input
                type="date"
                required
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
                className="w-full h-9 px-3 rounded-xl border border-[var(--of-border)] bg-[var(--of-bg)] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Hours</label>
              <input
                type="number"
                step="0.5"
                min="0.5"
                required
                value={form.hours}
                onChange={(e) => setForm({ ...form, hours: e.target.value })}
                className="w-full h-9 px-3 rounded-xl border border-[var(--of-border)] bg-[var(--of-bg)] text-sm"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Save Entry</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

