"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Plus, FolderKanban, Calendar, Users } from "lucide-react";
import { Card, CardContent } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Avatar } from "@/components/ui/Avatar";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";

interface ProjectItem {
  id: string;
  name: string;
  description?: string | null;
  status: string;
  priority: string;
  color: string;
  progress: number;
  deadline?: string | null;
  manager: { id: string; fullName: string };
  members: { user: { id: string; fullName: string } }[];
  taskStats: { total: number; done: number };
}

export default function ProjectsPage() {
  const { toast } = useToast();
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [users, setUsers] = useState<{ id: string; fullName: string }[]>([]);
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState({
    name: "",
    description: "",
    priority: "MEDIUM",
    deadline: "",
    color: "#6258E8",
    memberIds: [] as string[],
  });

  const load = async () => {
    const [pRes, uRes] = await Promise.all([fetch("/api/projects"), fetch("/api/users")]);
    if (pRes.ok) setProjects((await pRes.json()).projects || []);
    if (uRes.ok) setUsers((await uRes.json()).users || []);
  };

  useEffect(() => {
    load();
  }, []);

  const createProject = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/projects", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        deadline: form.deadline || null,
      }),
    });
    if (res.ok) {
      toast({ title: "Project created" });
      setCreateOpen(false);
      setForm({
        name: "",
        description: "",
        priority: "MEDIUM",
        deadline: "",
        color: "#6258E8",
        memberIds: [],
      });
      load();
    } else {
      const err = await res.json();
      toast({ title: "Error", description: err.error, type: "error" });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Projects</h1>
          <p className="text-sm text-[var(--of-text-secondary)]">
            Track milestones, tasks, files, and team collaboration
          </p>
        </div>
        <Button onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4" />
          New Project
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {projects.map((p) => (
          <Link key={p.id} href={`/projects/${p.id}`}>
            <Card className="h-full hover:border-[#6258E8]/50 transition-colors cursor-pointer">
              <CardContent className="space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="h-10 w-10 rounded-xl flex items-center justify-center text-white shrink-0"
                      style={{ backgroundColor: p.color }}
                    >
                      <FolderKanban className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-base font-semibold truncate">{p.name}</h3>
                      <p className="text-xs text-[var(--of-text-secondary)]">
                        Lead: {p.manager.fullName}
                      </p>
                    </div>
                  </div>
                  <Badge variant={p.status === "ACTIVE" ? "success" : "default"}>
                    {p.status}
                  </Badge>
                </div>

                {p.description && (
                  <p className="text-xs text-[var(--of-text-secondary)] line-clamp-2">
                    {p.description}
                  </p>
                )}

                <div>
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="text-[var(--of-text-secondary)]">Progress</span>
                    <span className="font-semibold">
                      {p.progress}% ({p.taskStats.done}/{p.taskStats.total} tasks)
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-[var(--of-surface-muted)] overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${p.progress}%`, backgroundColor: p.color }}
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-[var(--of-border)]">
                  <div className="flex -space-x-1.5">
                    {p.members.slice(0, 4).map((m) => (
                      <Avatar key={m.user.id} name={m.user.fullName} size="sm" />
                    ))}
                  </div>
                  <div className="flex items-center gap-3 text-xs text-[var(--of-text-secondary)]">
                    <span className="flex items-center gap-1">
                      <Users className="h-3.5 w-3.5" />
                      {p.members.length}
                    </span>
                    {p.deadline && (
                      <span className="flex items-center gap-1">
                        <Calendar className="h-3.5 w-3.5" />
                        {new Date(p.deadline).toLocaleDateString([], {
                          month: "short",
                          day: "numeric",
                        })}
                      </span>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create Project">
        <form onSubmit={createProject} className="space-y-3.5">
          <div>
            <label className="block text-xs font-medium mb-1">Project Name</label>
            <input
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full h-9 px-3 rounded-xl border border-[var(--of-border)] bg-[var(--of-bg)] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Description</label>
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full p-3 rounded-xl border border-[var(--of-border)] bg-[var(--of-bg)] text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Priority</label>
              <select
                value={form.priority}
                onChange={(e) => setForm({ ...form, priority: e.target.value })}
                className="w-full h-9 px-3 rounded-xl border border-[var(--of-border)] bg-[var(--of-bg)] text-sm"
              >
                <option value="LOW">Low</option>
                <option value="MEDIUM">Medium</option>
                <option value="HIGH">High</option>
                <option value="URGENT">Urgent</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Deadline</label>
              <input
                type="date"
                value={form.deadline}
                onChange={(e) => setForm({ ...form, deadline: e.target.value })}
                className="w-full h-9 px-3 rounded-xl border border-[var(--of-border)] bg-[var(--of-bg)] text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Team Members</label>
            <div className="max-h-32 overflow-y-auto rounded-xl border border-[var(--of-border)] p-2 space-y-1">
              {users.map((u) => (
                <label key={u.id} className="flex items-center gap-2 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.memberIds.includes(u.id)}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        memberIds: e.target.checked
                          ? [...prev.memberIds, u.id]
                          : prev.memberIds.filter((id) => id !== u.id),
                      }))
                    }
                  />
                  <span>{u.fullName}</span>
                </label>
              ))}
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Create Project</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

