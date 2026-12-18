"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Users,
  FolderKanban,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Video,
  Megaphone,
  Activity,
  SlidersHorizontal,
  ArrowUpRight,
} from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Cell,
} from "recharts";
import { Card, CardContent, CardHeader } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import { useAuth } from "@/components/layout/AuthContext";
import { formatRelativeTime } from "@/lib/utils";

interface DashboardData {
  roleView: string;
  kpis: {
    totalEmployees: number;
    onlineEmployees: number;
    activeProjects: number;
    completedTasks: number;
    pendingTasks: number;
    overdueTasks: number;
    myPendingTasks: number;
    myCompletedTasks: number;
  };
  projects: {
    id: string;
    name: string;
    status: string;
    progress: number;
    color: string;
    manager: { fullName: string };
    _count: { tasks: number; members: number };
  }[];
  upcomingMeetings: {
    id: string;
    title: string;
    roomCode: string;
    startTime: string;
    organizer: { fullName: string };
    _count: { participants: number };
  }[];
  announcements: {
    id: string;
    title: string;
    content: string;
    priority: string;
    createdAt: string;
    author: { fullName: string; designation: string };
  }[];
  recentActivity: {
    id: string;
    summary: string;
    createdAt: string;
    user?: { fullName: string } | null;
  }[];
  departmentPerformance: {
    name: string;
    color: string;
    members: number;
    totalTasks: number;
    completedTasks: number;
    rate: number;
  }[];
  statusCounts: { name: string; value: number; color: string }[];
  teamWorkload: { name: string; active: number; completed: number }[];
}

export default function OverviewPage() {
  const { user } = useAuth();
  const [days, setDays] = useState(30);
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [widgets, setWidgets] = useState({
    charts: true,
    projects: true,
    meetings: true,
    announcements: true,
    activity: true,
    departments: true,
  });

  useEffect(() => {
    const saved = localStorage.getItem("officeflow_widgets");
    if (saved) {
      try {
        setWidgets(JSON.parse(saved));
      } catch {
        // ignore
      }
    }
  }, []);

  useEffect(() => {
    setLoading(true);
    fetch(`/api/dashboard?days=${days}`)
      .then((r) => r.json())
      .then((d) => setData(d))
      .finally(() => setLoading(false));
  }, [days]);

  const toggleWidget = (key: keyof typeof widgets) => {
    const next = { ...widgets, [key]: !widgets[key] };
    setWidgets(next);
    localStorage.setItem("officeflow_widgets", JSON.stringify(next));
  };

  if (loading || !data) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-6 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-28" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Skeleton className="h-80" />
          <Skeleton className="h-80" />
        </div>
      </div>
    );
  }

  const kpiCards = [
    {
      label: "Total Employees",
      value: data.kpis.totalEmployees,
      sub: `${data.kpis.onlineEmployees} online now`,
      icon: Users,
      color: "text-[#6258E8]",
      bg: "bg-[#6258E8]/10",
    },
    {
      label: "Active Projects",
      value: data.kpis.activeProjects,
      sub: "In progress",
      icon: FolderKanban,
      color: "text-[#4F7DF3]",
      bg: "bg-[#4F7DF3]/10",
    },
    {
      label: "Completed Tasks",
      value: data.kpis.completedTasks,
      sub: `Last ${days} days`,
      icon: CheckCircle2,
      color: "text-[#16A37A]",
      bg: "bg-[#16A37A]/10",
    },
    {
      label: "Pending Tasks",
      value: data.kpis.pendingTasks,
      sub: `${data.kpis.myPendingTasks} assigned to you`,
      icon: Clock,
      color: "text-[#F4A340]",
      bg: "bg-[#F4A340]/12",
    },
    {
      label: "Overdue Tasks",
      value: data.kpis.overdueTasks,
      sub: "Needs attention",
      icon: AlertTriangle,
      color: "text-[#E85D75]",
      bg: "bg-[#E85D75]/10",
    },
    {
      label: "Upcoming Meetings",
      value: data.upcomingMeetings.length,
      sub: "Scheduled & live",
      icon: Video,
      color: "text-[#6258E8]",
      bg: "bg-[#6258E8]/10",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Good afternoon, {user?.fullName.split(" ")[0]}
          </h1>
          <p className="text-sm text-[var(--of-text-secondary)]">
            {user?.company.name} • {user?.role.replace("_", " ")} Overview
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={days}
            onChange={(e) => setDays(Number(e.target.value))}
            className="h-9 rounded-xl border border-[var(--of-border)] bg-[var(--of-surface)] px-3 text-xs font-medium"
          >
            <option value={7}>Last 7 days</option>
            <option value={30}>Last 30 days</option>
            <option value={90}>Last 90 days</option>
          </select>

          <div className="relative">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCustomizeOpen(!customizeOpen)}
            >
              <SlidersHorizontal className="h-4 w-4" />
              Widgets
            </Button>
            {customizeOpen && (
              <div className="absolute right-0 mt-2 w-52 rounded-xl border border-[var(--of-border)] bg-[var(--of-surface)] shadow-xl p-3 z-30 space-y-2">
                <div className="text-xs font-semibold text-[var(--of-text-secondary)]">
                  Visible Widgets
                </div>
                {(Object.keys(widgets) as (keyof typeof widgets)[]).map((k) => (
                  <label
                    key={k}
                    className="flex items-center justify-between text-xs capitalize cursor-pointer"
                  >
                    <span>{k}</span>
                    <input
                      type="checkbox"
                      checked={widgets[k]}
                      onChange={() => toggleWidget(k)}
                      className="accent-[#6258E8]"
                    />
                  </label>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        {kpiCards.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <Card key={kpi.label}>
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-[var(--of-text-secondary)]">
                    {kpi.label}
                  </span>
                  <div className={`h-8 w-8 rounded-xl ${kpi.bg} flex items-center justify-center`}>
                    <Icon className={`h-4 w-4 ${kpi.color}`} />
                  </div>
                </div>
                <div className="text-2xl font-bold mt-2">{kpi.value}</div>
                <div className="text-[11px] text-[var(--of-text-secondary)] mt-0.5">
                  {kpi.sub}
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Charts Row */}
      {widgets.charts && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card>
            <CardHeader>
              <div>
                <h2 className="text-sm font-semibold">Task Status Distribution</h2>
                <p className="text-xs text-[var(--of-text-secondary)]">
                  Live breakdown across workspace tasks
                </p>
              </div>
              <Link href="/tasks" className="text-xs text-[#6258E8] font-medium hover:underline">
                View Board
              </Link>
            </CardHeader>
            <CardContent className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.statusCounts}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--of-border)" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: "var(--of-text-secondary)" }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "var(--of-text-secondary)" }} />
                  <Tooltip />
                  <Bar dataKey="value" radius={[8, 8, 0, 0]}>
                    {data.statusCounts.map((entry, idx) => (
                      <Cell key={idx} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div>
                <h2 className="text-sm font-semibold">Team Workload</h2>
                <p className="text-xs text-[var(--of-text-secondary)]">
                  Active vs. completed tasks per member
                </p>
              </div>
              <Link href="/analytics" className="text-xs text-[#6258E8] font-medium hover:underline">
                Full Analytics
              </Link>
            </CardHeader>
            <CardContent className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.teamWorkload}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--of-border)" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: "var(--of-text-secondary)" }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "var(--of-text-secondary)" }} />
                  <Tooltip />
                  <Bar dataKey="active" name="Active" fill="#6258E8" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="completed" name="Completed" fill="#16A37A" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Middle Row: Projects + Meetings + Announcements */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {widgets.projects && (
          <Card className="lg:col-span-1">
            <CardHeader>
              <h2 className="text-sm font-semibold">Project Progress</h2>
              <Link href="/projects" className="text-xs text-[#6258E8] hover:underline">
                All Projects
              </Link>
            </CardHeader>
            <CardContent className="space-y-4">
              {data.projects.length === 0 ? (
                <p className="text-xs text-[var(--of-text-secondary)]">No projects yet.</p>
              ) : (
                data.projects.map((p) => (
                  <Link
                    key={p.id}
                    href={`/projects/${p.id}`}
                    className="block rounded-xl border border-[var(--of-border)] p-3 hover:bg-[var(--of-surface-muted)] transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium truncate">{p.name}</span>
                      <Badge variant="primary">{p.progress}%</Badge>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-[var(--of-surface-muted)] mt-2.5 overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${p.progress}%`, backgroundColor: p.color }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-[var(--of-text-secondary)] mt-2">
                      <span>Lead: {p.manager.fullName}</span>
                      <span>{p._count.tasks} tasks</span>
                    </div>
                  </Link>
                ))
              )}
            </CardContent>
          </Card>
        )}

        {widgets.meetings && (
          <Card>
            <CardHeader>
              <h2 className="text-sm font-semibold">Upcoming Meetings</h2>
              <Link href="/meetings" className="text-xs text-[#6258E8] hover:underline">
                Schedule
              </Link>
            </CardHeader>
            <CardContent className="space-y-3">
              {data.upcomingMeetings.length === 0 ? (
                <p className="text-xs text-[var(--of-text-secondary)]">
                  No upcoming meetings scheduled.
                </p>
              ) : (
                data.upcomingMeetings.map((m) => (
                  <div
                    key={m.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-[var(--of-border)] p-3"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium truncate">{m.title}</div>
                      <div className="text-xs text-[var(--of-text-secondary)]">
                        {new Date(m.startTime).toLocaleString([], {
                          month: "short",
                          day: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}{" "}
                        • {m._count.participants} invited
                      </div>
                    </div>
                    <Link href={`/meetings?join=${m.roomCode}`}>
                      <Button size="sm" variant="outline">
                        Join
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </Button>
                    </Link>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        )}

        {widgets.announcements && (
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <Megaphone className="h-4 w-4 text-[#6258E8]" />
                <h2 className="text-sm font-semibold">Company Announcements</h2>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              {data.announcements.length === 0 ? (
                <p className="text-xs text-[var(--of-text-secondary)]">No announcements yet.</p>
              ) : (
                data.announcements.map((a) => (
                  <div
                    key={a.id}
                    className="rounded-xl bg-[var(--of-surface-muted)] p-3.5 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold">{a.title}</span>
                      {a.priority === "IMPORTANT" && (
                        <Badge variant="warning">Important</Badge>
                      )}
                    </div>
                    <p className="text-xs text-[var(--of-text-secondary)] leading-relaxed">
                      {a.content}
                    </p>
                    <div className="text-[10px] text-[var(--of-text-secondary)] pt-1">
                      {a.author.fullName} • {formatRelativeTime(a.createdAt)}
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        )}
      </div>

      {/* Bottom Row: Department Performance + Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {widgets.departments && (
          <Card>
            <CardHeader>
              <h2 className="text-sm font-semibold">Department Performance</h2>
              <Link href="/departments" className="text-xs text-[#6258E8] hover:underline">
                Manage
              </Link>
            </CardHeader>
            <CardContent className="space-y-3">
              {data.departmentPerformance.map((d) => (
                <div key={d.name} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium">
                      {d.name}{" "}
                      <span className="text-[var(--of-text-secondary)]">
                        ({d.members} members)
                      </span>
                    </span>
                    <span className="font-semibold">
                      {d.completedTasks}/{d.totalTasks} tasks ({d.rate}%)
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-[var(--of-surface-muted)] overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${d.rate}%`, backgroundColor: d.color }}
                    />
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        )}

        {widgets.activity && (
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <Activity className="h-4 w-4 text-[#4F7DF3]" />
                <h2 className="text-sm font-semibold">Recent Team Activity</h2>
              </div>
              <Link href="/activity-logs" className="text-xs text-[#6258E8] hover:underline">
                All Logs
              </Link>
            </CardHeader>
            <CardContent className="space-y-3">
              {data.recentActivity.map((act) => (
                <div key={act.id} className="flex items-start gap-3 text-xs">
                  <div className="h-2 w-2 rounded-full bg-[#6258E8] mt-1.5 shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="text-[var(--of-text)]">{act.summary}</p>
                    <p className="text-[11px] text-[var(--of-text-secondary)]">
                      {formatRelativeTime(act.createdAt)}
                    </p>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}

