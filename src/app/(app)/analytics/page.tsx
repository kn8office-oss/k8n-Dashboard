"use client";

import React, { useEffect, useState } from "react";
import { Download, Printer } from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";
import { Card, CardContent, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";

interface AnalyticsData {
  summary: {
    totalProjects: number;
    projectCompletionRate: number;
    totalTasks: number;
    completedTasks: number;
    overdueTasks: number;
    taskCompletionRate: number;
    totalDepartments: number;
    totalLoggedHours: number;
  };
  projectBreakdown: { name: string; total: number; completed: number; rate: number }[];
  employeeDistribution: { name: string; assigned: number; completed: number }[];
}

export default function AnalyticsPage() {
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/analytics")
      .then(async (r) => {
        if (!r.ok) throw new Error((await r.json()).error || "Forbidden");
        return r.json();
      })
      .then(setData)
      .catch((e) => setError(e.message));
  }, []);

  if (error) {
    return (
      <Card>
        <CardContent className="p-8 text-center text-sm text-[#E85D75]">
          {error}
        </CardContent>
      </Card>
    );
  }

  if (!data) {
    return <div className="p-6 text-sm text-[var(--of-text-secondary)]">Calculating live analytics...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Analytics & Reports</h1>
          <p className="text-sm text-[var(--of-text-secondary)]">
            Real-time metrics calculated from your company database
          </p>
        </div>
        <div className="flex items-center gap-2">
          <a href="/api/analytics?format=csv">
            <Button variant="outline">
              <Download className="h-4 w-4" />
              Export CSV
            </Button>
          </a>
          <Button onClick={() => window.print()}>
            <Printer className="h-4 w-4" />
            Export PDF
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="text-xs text-[var(--of-text-secondary)]">Task Completion Rate</div>
            <div className="text-2xl font-bold mt-1">{data.summary.taskCompletionRate}%</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-xs text-[var(--of-text-secondary)]">Project Completion Rate</div>
            <div className="text-2xl font-bold mt-1">{data.summary.projectCompletionRate}%</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-xs text-[var(--of-text-secondary)]">Overdue Tasks</div>
            <div className="text-2xl font-bold mt-1 text-[#E85D75]">
              {data.summary.overdueTasks}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-xs text-[var(--of-text-secondary)]">Logged Hours</div>
            <div className="text-2xl font-bold mt-1">{data.summary.totalLoggedHours}h</div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <h2 className="text-sm font-semibold">Project Task Completion</h2>
          </CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.projectBreakdown}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--of-border)" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="total" name="Total Tasks" fill="#4F7DF3" radius={[6, 6, 0, 0]} />
                <Bar dataKey="completed" name="Completed" fill="#16A37A" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <h2 className="text-sm font-semibold">Employee Task Distribution</h2>
          </CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.employeeDistribution}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--of-border)" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="assigned" name="Assigned" fill="#6258E8" radius={[6, 6, 0, 0]} />
                <Bar dataKey="completed" name="Completed" fill="#16A37A" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

