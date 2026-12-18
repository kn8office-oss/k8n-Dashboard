"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Clock, Video, ArrowRight } from "lucide-react";
import { Card, CardContent, CardHeader } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { useAuth } from "@/components/layout/AuthContext";

export default function MyDashboardPage() {
  const { user } = useAuth();
  const [tasks, setTasks] = useState<
    { id: string; title: string; status: string; priority: string; dueDate?: string; project?: { name: string } }[]
  >([]);
  const [meetings, setMeetings] = useState<
    { id: string; title: string; roomCode: string; startTime: string }[]
  >([]);

  useEffect(() => {
    fetch("/api/tasks?scope=mine")
      .then((r) => r.json())
      .then((d) => setTasks(d.tasks || []));
    fetch("/api/meetings")
      .then((r) => r.json())
      .then((d) => setMeetings((d.meetings || []).slice(0, 4)));
  }, []);

  const pending = tasks.filter((t) => t.status !== "COMPLETED");
  const completed = tasks.filter((t) => t.status === "COMPLETED");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">My Dashboard</h1>
        <p className="text-sm text-[var(--of-text-secondary)]">
          Personal focus view for {user?.fullName} ({user?.designation})
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <div className="text-xs text-[var(--of-text-secondary)]">My Open Tasks</div>
              <div className="text-2xl font-bold mt-1">{pending.length}</div>
            </div>
            <Clock className="h-8 w-8 text-[#F4A340]" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <div className="text-xs text-[var(--of-text-secondary)]">Completed by Me</div>
              <div className="text-2xl font-bold mt-1">{completed.length}</div>
            </div>
            <CheckCircle2 className="h-8 w-8 text-[#16A37A]" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <div className="text-xs text-[var(--of-text-secondary)]">Upcoming Meetings</div>
              <div className="text-2xl font-bold mt-1">{meetings.length}</div>
            </div>
            <Video className="h-8 w-8 text-[#6258E8]" />
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <h2 className="text-sm font-semibold">My Assigned Tasks</h2>
            <Link href="/tasks" className="text-xs text-[#6258E8] hover:underline flex items-center gap-1">
              Open Task Board <ArrowRight className="h-3 w-3" />
            </Link>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {pending.length === 0 ? (
              <p className="text-xs text-[var(--of-text-secondary)]">You have no pending tasks.</p>
            ) : (
              pending.map((t) => (
                <div
                  key={t.id}
                  className="flex items-center justify-between rounded-xl border border-[var(--of-border)] p-3"
                >
                  <div>
                    <div className="text-sm font-medium">{t.title}</div>
                    <div className="text-xs text-[var(--of-text-secondary)]">
                      {t.project?.name || "General"} •{" "}
                      {t.dueDate ? `Due ${new Date(t.dueDate).toLocaleDateString()}` : "No due date"}
                    </div>
                  </div>
                  <Badge variant={t.priority === "URGENT" || t.priority === "HIGH" ? "danger" : "primary"}>
                    {t.priority}
                  </Badge>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <h2 className="text-sm font-semibold">My Schedule</h2>
            <Link href="/meetings" className="text-xs text-[#6258E8] hover:underline">
              All Meetings
            </Link>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {meetings.map((m) => (
              <div
                key={m.id}
                className="flex items-center justify-between rounded-xl border border-[var(--of-border)] p-3"
              >
                <div>
                  <div className="text-sm font-medium">{m.title}</div>
                  <div className="text-xs text-[var(--of-text-secondary)]">
                    {new Date(m.startTime).toLocaleString()}
                  </div>
                </div>
                <Link href={`/meetings?join=${m.roomCode}`}>
                  <Button size="sm">Join</Button>
                </Link>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

