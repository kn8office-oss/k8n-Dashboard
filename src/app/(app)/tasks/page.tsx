"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Plus,
  LayoutGrid,
  List,
  Calendar as CalendarIcon,
  GanttChart,
  MessageSquare,
  CheckSquare,
  AlertCircle,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Avatar } from "@/components/ui/Avatar";
import { Modal } from "@/components/ui/Modal";
import { useAuth } from "@/components/layout/AuthContext";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/utils";

interface TaskItem {
  id: string;
  title: string;
  description?: string | null;
  status: string;
  priority: string;
  labels: string;
  startDate?: string | null;
  dueDate?: string | null;
  project?: { id: string; name: string; color: string } | null;
  creator: { id: string; fullName: string };
  sourceMessage?: {
    id: string;
    content: string;
    sender: { fullName: string };
    channel?: { name: string } | null;
  } | null;
  assignees: { user: { id: string; fullName: string } }[];
  subtasks: { id: string; title: string; completed: boolean }[];
  comments: { id: string; content: string; createdAt: string; author: { fullName: string } }[];
}

const STATUSES = [
  { key: "TODO", label: "To Do", color: "bg-[#7A8498]" },
  { key: "IN_PROGRESS", label: "In Progress", color: "bg-[#4F7DF3]" },
  { key: "IN_REVIEW", label: "In Review", color: "bg-[#6258E8]" },
  { key: "COMPLETED", label: "Completed", color: "bg-[#16A37A]" },
  { key: "BLOCKED", label: "Blocked", color: "bg-[#E85D75]" },
];

export default function TasksPage() {
  const { user, hasPerm } = useAuth();
  const { toast } = useToast();
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [users, setUsers] = useState<{ id: string; fullName: string }[]>([]);
  const [projects, setProjects] = useState<{ id: string; name: string }[]>([]);
  const [view, setView] = useState<"kanban" | "list" | "calendar" | "timeline">("kanban");
  const [scope, setScope] = useState<"all" | "mine" | "assigned_by_me">("all");
  const [loading, setLoading] = useState(true);

  const [createOpen, setCreateOpen] = useState(false);
  const [selectedTask, setSelectedTask] = useState<TaskItem | null>(null);
  const [newSubtask, setNewSubtask] = useState("");
  const [newComment, setNewComment] = useState("");

  const [form, setForm] = useState({
    title: "",
    description: "",
    projectId: "",
    priority: "MEDIUM",
    status: "TODO",
    dueDate: "",
    assigneeIds: [] as string[],
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [tRes, uRes, pRes] = await Promise.all([
        fetch(`/api/tasks?scope=${scope}`),
        fetch("/api/users"),
        fetch("/api/projects"),
      ]);
      if (tRes.ok) setTasks((await tRes.json()).tasks || []);
      if (uRes.ok) setUsers((await uRes.json()).users || []);
      if (pRes.ok) setProjects((await pRes.json()).projects || []);
    } finally {
      setLoading(false);
    }
  }, [scope]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const s = params.get("scope");
    if (s === "mine" || s === "assigned_by_me" || s === "all") {
      setScope(s);
    }
    if (params.get("new") === "1") {
      setCreateOpen(true);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        projectId: form.projectId || null,
        dueDate: form.dueDate || null,
      }),
    });
    if (res.ok) {
      toast({ title: "Task created" });
      setCreateOpen(false);
      setForm({
        title: "",
        description: "",
        projectId: "",
        priority: "MEDIUM",
        status: "TODO",
        dueDate: "",
        assigneeIds: [],
      });
      loadData();
    } else {
      const err = await res.json();
      toast({ title: "Error", description: err.error, type: "error" });
    }
  };

  const updateTaskStatus = async (taskId: string, status: string) => {
    setTasks((prev) => prev.map((t) => (t.id === taskId ? { ...t, status } : t)));
    const res = await fetch(`/api/tasks/${taskId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      toast({ title: "Task moved", description: `Status: ${status.replace("_", " ")}` });
      if (selectedTask?.id === taskId) {
        setSelectedTask((prev) => (prev ? { ...prev, status } : prev));
      }
    }
  };

  const updateTaskAssignees = async (taskId: string, assigneeIds: string[]) => {
    const res = await fetch(`/api/tasks/${taskId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ assigneeIds }),
    });
    if (res.ok) {
      const { task: updated } = await res.json();
      setTasks((prev) => prev.map((t) => (t.id === taskId ? { ...t, ...updated } : t)));
      setSelectedTask((prev) => (prev?.id === taskId ? { ...prev, ...updated } : prev));
      toast({ title: "Assignees updated" });
    }
  };

  const updateTaskPriority = async (taskId: string, priority: string) => {
    const res = await fetch(`/api/tasks/${taskId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ priority }),
    });
    if (res.ok) {
      setTasks((prev) => prev.map((t) => (t.id === taskId ? { ...t, priority } : t)));
      setSelectedTask((prev) => (prev?.id === taskId ? { ...prev, priority } : prev));
      toast({ title: "Priority updated" });
    }
  };

  const toggleSubtask = async (taskId: string, subtaskId: string) => {
    const res = await fetch(`/api/tasks/${taskId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ toggleSubtaskId: subtaskId }),
    });
    if (res.ok) {
      const { subtask } = await res.json();
      const updateList = (list: TaskItem[]) =>
        list.map((t) =>
          t.id === taskId
            ? {
                ...t,
                subtasks: t.subtasks.map((s) => (s.id === subtaskId ? subtask : s)),
              }
            : t
        );
      setTasks(updateList);
      setSelectedTask((prev) =>
        prev
          ? {
              ...prev,
              subtasks: prev.subtasks.map((s) => (s.id === subtaskId ? subtask : s)),
            }
          : prev
      );
    }
  };

  const addSubtask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTask || !newSubtask.trim()) return;
    const res = await fetch(`/api/tasks/${selectedTask.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ addSubtask: newSubtask }),
    });
    if (res.ok) {
      const { subtask } = await res.json();
      setNewSubtask("");
      setSelectedTask((prev) =>
        prev ? { ...prev, subtasks: [...prev.subtasks, subtask] } : prev
      );
      loadData();
    }
  };

  const addComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTask || !newComment.trim()) return;
    const res = await fetch(`/api/tasks/${selectedTask.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ addComment: newComment }),
    });
    if (res.ok) {
      const { comment } = await res.json();
      setNewComment("");
      setSelectedTask((prev) =>
        prev ? { ...prev, comments: [...prev.comments, comment] } : prev
      );
      loadData();
    }
  };

  const priorityBadge = (p: string) => {
    if (p === "URGENT" || p === "HIGH") return "danger";
    if (p === "MEDIUM") return "warning";
    return "default";
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Task Management</h1>
          <p className="text-sm text-[var(--of-text-secondary)]">
            Drag-and-drop Kanban, list, calendar & timeline views
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={scope}
            onChange={(e) => setScope(e.target.value as typeof scope)}
            className="h-9 rounded-xl border border-[var(--of-border)] bg-[var(--of-surface)] px-3 text-xs font-medium"
          >
            <option value="all">All Workspace Tasks</option>
            <option value="mine">My Tasks</option>
            <option value="assigned_by_me">Assigned by Me</option>
          </select>

          <div className="flex rounded-xl border border-[var(--of-border)] bg-[var(--of-surface)] p-0.5">
            {[
              { id: "kanban", icon: LayoutGrid, label: "Kanban" },
              { id: "list", icon: List, label: "List" },
              { id: "calendar", icon: CalendarIcon, label: "Calendar" },
              { id: "timeline", icon: GanttChart, label: "Timeline" },
            ].map((v) => {
              const Icon = v.icon;
              return (
                <button
                  key={v.id}
                  onClick={() => setView(v.id as typeof view)}
                  className={cn(
                    "flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors",
                    view === v.id
                      ? "bg-[#6258E8] text-white"
                      : "text-[var(--of-text-secondary)] hover:text-[var(--of-text)]"
                  )}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span className="hidden md:inline">{v.label}</span>
                </button>
              );
            })}
          </div>

          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" />
            New Task
          </Button>
        </div>
      </div>

      {loading ? (
        <div className="text-sm text-[var(--of-text-secondary)] py-12 text-center">
          Loading tasks...
        </div>
      ) : view === "kanban" ? (
        <div className="grid grid-cols-1 md:grid-cols-3 xl:grid-cols-5 gap-4 items-start">
          {STATUSES.map((col) => {
            const colTasks = tasks.filter((t) => t.status === col.key);
            return (
              <div
                key={col.key}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  const taskId = e.dataTransfer.getData("text/plain");
                  if (taskId) updateTaskStatus(taskId, col.key);
                }}
                className="rounded-2xl border border-[var(--of-border)] bg-[var(--of-surface-muted)]/60 p-3 min-h-[420px]"
              >
                <div className="flex items-center justify-between mb-3 px-1">
                  <div className="flex items-center gap-2">
                    <span className={`h-2.5 w-2.5 rounded-full ${col.color}`} />
                    <span className="text-xs font-semibold">{col.label}</span>
                  </div>
                  <Badge>{colTasks.length}</Badge>
                </div>

                <div className="space-y-2.5">
                  {colTasks.map((task) => {
                    const isOverdue =
                      task.status !== "COMPLETED" &&
                      task.dueDate &&
                      new Date(task.dueDate) < new Date();
                    return (
                      <div
                        key={task.id}
                        draggable
                        onDragStart={(e) => e.dataTransfer.setData("text/plain", task.id)}
                        onClick={() => setSelectedTask(task)}
                        className="rounded-xl border border-[var(--of-border)] bg-[var(--of-surface)] p-3 shadow-sm cursor-pointer hover:border-[#6258E8]/50 transition-colors space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <Badge variant={priorityBadge(task.priority)}>
                            {task.priority}
                          </Badge>
                          {task.sourceMessage && (
                            <span
                              title="Converted from chat message"
                              className="text-[10px] text-[#6258E8] flex items-center gap-1 font-medium"
                            >
                              <MessageSquare className="h-3 w-3" />
                              Chat
                            </span>
                          )}
                        </div>
                        <div className="text-sm font-medium leading-snug">
                          {task.title}
                        </div>
                        {task.project && (
                          <div className="text-[11px] text-[var(--of-text-secondary)]">
                            {task.project.name}
                          </div>
                        )}
                        <div className="flex items-center justify-between pt-1">
                          <div className="flex -space-x-1.5">
                            {task.assignees.map((a) => (
                              <Avatar key={a.user.id} name={a.user.fullName} size="sm" />
                            ))}
                          </div>
                          {task.dueDate && (
                            <span
                              className={cn(
                                "text-[11px] flex items-center gap-1",
                                isOverdue
                                  ? "text-[#E85D75] font-semibold"
                                  : "text-[var(--of-text-secondary)]"
                              )}
                            >
                              {isOverdue && <AlertCircle className="h-3 w-3" />}
                              {new Date(task.dueDate).toLocaleDateString([], {
                                month: "short",
                                day: "numeric",
                              })}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      ) : view === "list" ? (
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[var(--of-border)] text-xs text-[var(--of-text-secondary)]">
                <tr>
                  <th className="p-3.5 font-medium">Task</th>
                  <th className="p-3.5 font-medium">Project</th>
                  <th className="p-3.5 font-medium">Status</th>
                  <th className="p-3.5 font-medium">Priority</th>
                  <th className="p-3.5 font-medium">Assignees</th>
                  <th className="p-3.5 font-medium">Due Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--of-border)]">
                {tasks.map((t) => (
                  <tr
                    key={t.id}
                    onClick={() => setSelectedTask(t)}
                    className="hover:bg-[var(--of-surface-muted)] cursor-pointer"
                  >
                    <td className="p-3.5 font-medium">{t.title}</td>
                    <td className="p-3.5 text-xs text-[var(--of-text-secondary)]">
                      {t.project?.name || "—"}
                    </td>
                    <td className="p-3.5">
                      <select
                        value={t.status}
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) => updateTaskStatus(t.id, e.target.value)}
                        className="rounded-lg border border-[var(--of-border)] bg-[var(--of-bg)] px-2 py-1 text-xs"
                      >
                        {STATUSES.map((s) => (
                          <option key={s.key} value={s.key}>
                            {s.label}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="p-3.5">
                      <Badge variant={priorityBadge(t.priority)}>{t.priority}</Badge>
                    </td>
                    <td className="p-3.5">
                      <div className="flex -space-x-1.5">
                        {t.assignees.map((a) => (
                          <Avatar key={a.user.id} name={a.user.fullName} size="sm" />
                        ))}
                      </div>
                    </td>
                    <td className="p-3.5 text-xs text-[var(--of-text-secondary)]">
                      {t.dueDate ? new Date(t.dueDate).toLocaleDateString() : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      ) : view === "calendar" ? (
        <Card>
          <CardContent className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {tasks
              .filter((t) => t.dueDate)
              .sort(
                (a, b) =>
                  new Date(a.dueDate!).getTime() - new Date(b.dueDate!).getTime()
              )
              .map((t) => (
                <div
                  key={t.id}
                  onClick={() => setSelectedTask(t)}
                  className="rounded-xl border border-[var(--of-border)] p-3 cursor-pointer hover:bg-[var(--of-surface-muted)]"
                >
                  <div className="text-xs font-semibold text-[#6258E8]">
                    {new Date(t.dueDate!).toDateString()}
                  </div>
                  <div className="text-sm font-medium mt-1">{t.title}</div>
                  <div className="flex items-center justify-between mt-2">
                    <Badge>{t.status.replace("_", " ")}</Badge>
                    <Badge variant={priorityBadge(t.priority)}>{t.priority}</Badge>
                  </div>
                </div>
              ))}
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="space-y-3">
            {tasks.map((t) => {
              const pct =
                t.status === "COMPLETED"
                  ? 100
                  : t.status === "IN_REVIEW"
                  ? 75
                  : t.status === "IN_PROGRESS"
                  ? 45
                  : 15;
              return (
                <div key={t.id} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium">{t.title}</span>
                    <span className="text-[var(--of-text-secondary)]">
                      {t.dueDate
                        ? `Due ${new Date(t.dueDate).toLocaleDateString()}`
                        : "No deadline"}
                    </span>
                  </div>
                  <div className="h-3 w-full rounded-full bg-[var(--of-surface-muted)] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#6258E8] to-[#4F7DF3]"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}

      {/* Create Task Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create New Task"
      >
        <form onSubmit={handleCreateTask} className="space-y-3.5">
          <div>
            <label className="block text-xs font-medium mb-1">Task Title</label>
            <input
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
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
              <label className="block text-xs font-medium mb-1">Project</label>
              <select
                value={form.projectId}
                onChange={(e) => setForm({ ...form, projectId: e.target.value })}
                className="w-full h-9 px-3 rounded-xl border border-[var(--of-border)] bg-[var(--of-bg)] text-sm"
              >
                <option value="">General</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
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
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Due Date</label>
            <input
              type="date"
              value={form.dueDate}
              onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
              className="w-full h-9 px-3 rounded-xl border border-[var(--of-border)] bg-[var(--of-bg)] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Assignees</label>
            <div className="max-h-32 overflow-y-auto rounded-xl border border-[var(--of-border)] p-2 space-y-1">
              {(hasPerm("tasks:assign") ? users : users.filter((u) => u.id === user?.id)).map((u) => (
                <label key={u.id} className="flex items-center gap-2 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.assigneeIds.includes(u.id)}
                    onChange={(e) => {
                      setForm((prev) => ({
                        ...prev,
                        assigneeIds: e.target.checked
                          ? [...prev.assigneeIds, u.id]
                          : prev.assigneeIds.filter((id) => id !== u.id),
                      }));
                    }}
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
            <Button type="submit">Create Task</Button>
          </div>
        </form>
      </Modal>

      {/* Task Detail Modal */}
      <Modal
        open={!!selectedTask}
        onClose={() => setSelectedTask(null)}
        title={selectedTask?.title || "Task Details"}
        maxWidth="max-w-2xl"
      >
        {selectedTask && (
          <div className="space-y-5">
            {selectedTask.sourceMessage && (
              <div className="rounded-xl border border-[#6258E8]/30 bg-[#6258E8]/5 p-3 text-xs">
                <div className="font-semibold text-[#6258E8] flex items-center gap-1.5">
                  <MessageSquare className="h-3.5 w-3.5" />
                  Linked Source Message from {selectedTask.sourceMessage.sender.fullName}
                </div>
                <p className="mt-1 italic text-[var(--of-text)]">
                  &ldquo;{selectedTask.sourceMessage.content}&rdquo;
                </p>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3">
              <select
                value={selectedTask.status}
                onChange={(e) => updateTaskStatus(selectedTask.id, e.target.value)}
                className="h-8 rounded-lg border border-[var(--of-border)] bg-[var(--of-bg)] px-2.5 text-xs font-medium"
              >
                {STATUSES.map((s) => (
                  <option key={s.key} value={s.key}>
                    {s.label}
                  </option>
                ))}
              </select>
              <select
                value={selectedTask.priority}
                onChange={(e) => updateTaskPriority(selectedTask.id, e.target.value)}
                className="h-8 rounded-lg border border-[var(--of-border)] bg-[var(--of-bg)] px-2.5 text-xs font-medium"
              >
                <option value="LOW">Low Priority</option>
                <option value="MEDIUM">Medium Priority</option>
                <option value="HIGH">High Priority</option>
                <option value="URGENT">Urgent Priority</option>
              </select>
              {selectedTask.project && (
                <Badge variant="secondary">{selectedTask.project.name}</Badge>
              )}
            </div>

            {/* Assign / Reassign Employees */}
            <div className="space-y-1.5">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--of-text-secondary)]">
                Assigned Employees
              </h4>
              <div className="flex flex-wrap gap-2">
                {(hasPerm("tasks:assign") ? users : users.filter((u) => u.id === user?.id)).map((u) => {
                  const isAssigned = selectedTask.assignees.some((a) => a.user.id === u.id);
                  return (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() => {
                        const currentIds = selectedTask.assignees.map((a) => a.user.id);
                        const nextIds = isAssigned
                          ? currentIds.filter((id) => id !== u.id)
                          : [...currentIds, u.id];
                        updateTaskAssignees(selectedTask.id, nextIds);
                      }}
                      className={cn(
                        "px-2.5 py-1 rounded-full text-xs font-medium border transition-colors",
                        isAssigned
                          ? "border-[#6258E8] bg-[#6258E8]/10 text-[#6258E8]"
                          : "border-[var(--of-border)] text-[var(--of-text-secondary)] hover:bg-[var(--of-surface-muted)]"
                      )}
                    >
                      {isAssigned ? "✓ " : "+ "}
                      {u.fullName}
                    </button>
                  );
                })}
              </div>
            </div>

            {selectedTask.description && (
              <p className="text-sm text-[var(--of-text-secondary)]">
                {selectedTask.description}
              </p>
            )}

            {/* Subtasks */}
            <div className="space-y-2">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--of-text-secondary)] flex items-center gap-1.5">
                <CheckSquare className="h-3.5 w-3.5" />
                Subtasks ({selectedTask.subtasks.filter((s) => s.completed).length}/
                {selectedTask.subtasks.length})
              </h4>
              <div className="space-y-1.5">
                {selectedTask.subtasks.map((s) => (
                  <label
                    key={s.id}
                    className="flex items-center gap-2 text-sm cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={s.completed}
                      onChange={() => toggleSubtask(selectedTask.id, s.id)}
                      className="accent-[#6258E8]"
                    />
                    <span className={s.completed ? "line-through text-[var(--of-text-secondary)]" : ""}>
                      {s.title}
                    </span>
                  </label>
                ))}
              </div>
              <form onSubmit={addSubtask} className="flex gap-2 pt-1">
                <input
                  value={newSubtask}
                  onChange={(e) => setNewSubtask(e.target.value)}
                  placeholder="Add a subtask..."
                  className="flex-1 h-8 px-3 rounded-lg border border-[var(--of-border)] bg-[var(--of-bg)] text-xs"
                />
                <Button type="submit" size="sm" variant="outline">
                  Add
                </Button>
              </form>
            </div>

            {/* Comments */}
            <div className="space-y-2.5 pt-2 border-t border-[var(--of-border)]">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--of-text-secondary)]">
                Comments ({selectedTask.comments.length})
              </h4>
              <div className="space-y-2 max-h-40 overflow-y-auto">
                {selectedTask.comments.map((c) => (
                  <div
                    key={c.id}
                    className="rounded-xl bg-[var(--of-surface-muted)] p-2.5 text-xs"
                  >
                    <div className="font-semibold">{c.author.fullName}</div>
                    <p className="mt-0.5">{c.content}</p>
                  </div>
                ))}
              </div>
              <form onSubmit={addComment} className="flex gap-2">
                <input
                  value={newComment}
                  onChange={(e) => setNewComment(e.target.value)}
                  placeholder="Write a comment..."
                  className="flex-1 h-9 px-3 rounded-xl border border-[var(--of-border)] bg-[var(--of-bg)] text-xs"
                />
                <Button type="submit" size="sm">
                  Comment
                </Button>
              </form>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

