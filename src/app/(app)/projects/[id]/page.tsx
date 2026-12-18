"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, Plus } from "lucide-react";
import { Card, CardContent, CardHeader } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Avatar } from "@/components/ui/Avatar";
import { cn, formatBytes } from "@/lib/utils";

type TabKey = "overview" | "tasks" | "discussion" | "files" | "members" | "timeline" | "activity";

interface ProjectDetail {
  id: string;
  name: string;
  description?: string | null;
  status: string;
  priority: string;
  color: string;
  startDate?: string | null;
  deadline?: string | null;
  manager: { fullName: string; designation: string };
  members: { role: string; user: { id: string; fullName: string; designation: string; availability: string } }[];
  milestones: { id: string; title: string; dueDate?: string | null; completed: boolean }[];
  tasks: { id: string; title: string; status: string; priority: string; dueDate?: string | null }[];
  files: { id: string; name: string; size: number; uploader: { fullName: string } }[];
  documents: { id: string; title: string; author: { fullName: string } }[];
  channels: {
    id: string;
    name: string;
    messages: { id: string; content: string; createdAt: string; sender: { fullName: string } }[];
  }[];
}

export default function ProjectWorkspacePage() {
  const params = useParams<{ id: string }>();
  const [project, setProject] = useState<ProjectDetail | null>(null);
  const [tab, setTab] = useState<TabKey>("overview");
  const [newMilestone, setNewMilestone] = useState("");

  const load = useCallback(async () => {
    const res = await fetch(`/api/projects/${params.id}`);
    if (res.ok) setProject((await res.json()).project);
  }, [params.id]);

  useEffect(() => {
    load();
  }, [load]);

  const addMilestone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMilestone.trim()) return;
    await fetch(`/api/projects/${params.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ addMilestone: { title: newMilestone } }),
    });
    setNewMilestone("");
    load();
  };

  const toggleMilestone = async (milestoneId: string) => {
    await fetch(`/api/projects/${params.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ toggleMilestoneId: milestoneId }),
    });
    load();
  };

  if (!project) {
    return <div className="p-6 text-sm text-[var(--of-text-secondary)]">Loading project workspace...</div>;
  }

  const tabs: { key: TabKey; label: string }[] = [
    { key: "overview", label: "Overview" },
    { key: "tasks", label: `Tasks (${project.tasks.length})` },
    { key: "discussion", label: "Discussion" },
    { key: "files", label: `Files (${project.files.length})` },
    { key: "members", label: `Members (${project.members.length})` },
    { key: "timeline", label: "Timeline" },
    { key: "activity", label: "Activity" },
  ];

  const doneCount = project.tasks.filter((t) => t.status === "COMPLETED").length;
  const progress =
    project.tasks.length > 0 ? Math.round((doneCount / project.tasks.length) * 100) : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <Link
            href="/projects"
            className="inline-flex items-center gap-1.5 text-xs text-[var(--of-text-secondary)] hover:text-[var(--of-text)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Projects
          </Link>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight">{project.name}</h1>
            <Badge variant="success">{project.status}</Badge>
            <Badge variant="primary">{progress}% Complete</Badge>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1 border-b border-[var(--of-border)] pb-2">
        {tabs.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={cn(
              "px-3.5 py-2 rounded-xl text-xs font-medium transition-colors",
              tab === t.key
                ? "bg-[#6258E8] text-white"
                : "text-[var(--of-text-secondary)] hover:bg-[var(--of-surface-muted)]"
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "overview" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Card className="lg:col-span-2">
            <CardHeader>
              <h2 className="text-sm font-semibold">Project Summary</h2>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-[var(--of-text-secondary)]">
                {project.description || "No description provided."}
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 pt-2">
                <div className="rounded-xl bg-[var(--of-surface-muted)] p-3">
                  <div className="text-xs text-[var(--of-text-secondary)]">Manager</div>
                  <div className="text-sm font-semibold mt-0.5">{project.manager.fullName}</div>
                </div>
                <div className="rounded-xl bg-[var(--of-surface-muted)] p-3">
                  <div className="text-xs text-[var(--of-text-secondary)]">Deadline</div>
                  <div className="text-sm font-semibold mt-0.5">
                    {project.deadline ? new Date(project.deadline).toLocaleDateString() : "Flexible"}
                  </div>
                </div>
                <div className="rounded-xl bg-[var(--of-surface-muted)] p-3">
                  <div className="text-xs text-[var(--of-text-secondary)]">Tasks Completed</div>
                  <div className="text-sm font-semibold mt-0.5">
                    {doneCount} / {project.tasks.length}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <h2 className="text-sm font-semibold">Milestones</h2>
            </CardHeader>
            <CardContent className="space-y-3">
              {project.milestones.map((m) => (
                <label key={m.id} className="flex items-center gap-2.5 text-sm cursor-pointer">
                  <input
                    type="checkbox"
                    checked={m.completed}
                    onChange={() => toggleMilestone(m.id)}
                    className="accent-[#6258E8]"
                  />
                  <span className={m.completed ? "line-through text-[var(--of-text-secondary)]" : ""}>
                    {m.title}
                  </span>
                </label>
              ))}
              <form onSubmit={addMilestone} className="flex gap-2 pt-2">
                <input
                  value={newMilestone}
                  onChange={(e) => setNewMilestone(e.target.value)}
                  placeholder="Add milestone..."
                  className="flex-1 h-8 px-3 rounded-lg border border-[var(--of-border)] bg-[var(--of-bg)] text-xs"
                />
                <Button type="submit" size="sm" variant="outline">
                  <Plus className="h-3.5 w-3.5" />
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
      )}

      {tab === "tasks" && (
        <Card>
          <CardContent className="divide-y divide-[var(--of-border)]">
            {project.tasks.map((t) => (
              <div key={t.id} className="py-3 flex items-center justify-between">
                <div>
                  <div className="text-sm font-medium">{t.title}</div>
                  <div className="text-xs text-[var(--of-text-secondary)]">
                    {t.dueDate ? `Due ${new Date(t.dueDate).toLocaleDateString()}` : "No due date"}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Badge>{t.status.replace("_", " ")}</Badge>
                  <Badge variant="primary">{t.priority}</Badge>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {tab === "discussion" && (
        <Card>
          <CardHeader>
            <h2 className="text-sm font-semibold">Project Channel Discussion</h2>
            <Link href="/channels" className="text-xs text-[#6258E8] hover:underline">
              Open in Channels
            </Link>
          </CardHeader>
          <CardContent className="space-y-3">
            {project.channels.length === 0 ? (
              <p className="text-xs text-[var(--of-text-secondary)]">
                No channel linked yet. Create a project channel in Channels.
              </p>
            ) : (
              project.channels[0].messages.map((m) => (
                <div key={m.id} className="rounded-xl bg-[var(--of-surface-muted)] p-3 text-xs">
                  <div className="font-semibold">{m.sender.fullName}</div>
                  <p className="mt-1">{m.content}</p>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      )}

      {tab === "files" && (
        <Card>
          <CardContent className="divide-y divide-[var(--of-border)]">
            {project.files.length === 0 ? (
              <p className="text-xs text-[var(--of-text-secondary)] py-4">No project files uploaded yet.</p>
            ) : (
              project.files.map((f) => (
                <div key={f.id} className="py-3 flex items-center justify-between text-sm">
                  <span>{f.name}</span>
                  <div className="flex items-center gap-3 text-xs text-[var(--of-text-secondary)]">
                    <span>{formatBytes(f.size)}</span>
                    <a href={`/api/files/${f.id}`} className="text-[#6258E8] hover:underline">
                      Download
                    </a>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      )}

      {tab === "members" && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {project.members.map((m) => (
            <Card key={m.user.id}>
              <CardContent className="flex items-center gap-3 p-4">
                <Avatar name={m.user.fullName} availability={m.user.availability} />
                <div>
                  <div className="text-sm font-semibold">{m.user.fullName}</div>
                  <div className="text-xs text-[var(--of-text-secondary)]">
                    {m.user.designation} • {m.role}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {tab === "timeline" && (
        <Card>
          <CardContent className="space-y-3">
            {project.milestones.map((m) => (
              <div key={m.id} className="flex items-center gap-3 text-sm">
                <CheckCircle2
                  className={cn(
                    "h-5 w-5",
                    m.completed ? "text-[#16A37A]" : "text-[var(--of-text-secondary)]"
                  )}
                />
                <div className="flex-1">
                  <div className="font-medium">{m.title}</div>
                  <div className="text-xs text-[var(--of-text-secondary)]">
                    {m.dueDate ? new Date(m.dueDate).toDateString() : "No target date"}
                  </div>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {tab === "activity" && (
        <Card>
          <CardContent className="text-xs text-[var(--of-text-secondary)] py-6">
            Project progress: {progress}% ({doneCount} of {project.tasks.length} tasks completed).
          </CardContent>
        </Card>
      )}
    </div>
  );
}

