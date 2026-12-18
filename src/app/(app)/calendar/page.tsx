"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Calendar as CalendarIcon, Video, CheckSquare } from "lucide-react";
import { Card, CardContent, CardHeader } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";

export default function CalendarPage() {
  const [tasks, setTasks] = useState<{ id: string; title: string; dueDate?: string; status: string }[]>([]);
  const [meetings, setMeetings] = useState<{ id: string; title: string; startTime: string; roomCode: string }[]>([]);

  useEffect(() => {
    fetch("/api/tasks").then((r) => r.json()).then((d) => setTasks(d.tasks || []));
    fetch("/api/meetings").then((r) => r.json()).then((d) => setMeetings(d.meetings || []));
  }, []);

  const events = [
    ...meetings.map((m) => ({
      id: `m-${m.id}`,
      date: m.startTime,
      title: m.title,
      kind: "Meeting" as const,
      href: `/meetings?join=${m.roomCode}`,
    })),
    ...tasks
      .filter((t) => t.dueDate)
      .map((t) => ({
        id: `t-${t.id}`,
        date: t.dueDate!,
        title: t.title,
        kind: "Task Due" as const,
        href: "/tasks",
      })),
  ].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Unified Calendar</h1>
        <p className="text-sm text-[var(--of-text-secondary)]">
          All scheduled meetings and task deadlines in one timeline
        </p>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <CalendarIcon className="h-4 w-4 text-[#6258E8]" />
            <h2 className="text-sm font-semibold">Upcoming Schedule ({events.length})</h2>
          </div>
        </CardHeader>
        <CardContent className="divide-y divide-[var(--of-border)]">
          {events.length === 0 ? (
            <p className="text-xs text-[var(--of-text-secondary)] py-6">No scheduled events.</p>
          ) : (
            events.map((ev) => (
              <Link
                key={ev.id}
                href={ev.href}
                className="py-3.5 flex items-center justify-between gap-4 hover:bg-[var(--of-surface-muted)] px-2 rounded-xl transition-colors"
              >
                <div className="flex items-center gap-3">
                  {ev.kind === "Meeting" ? (
                    <Video className="h-4 w-4 text-[#6258E8]" />
                  ) : (
                    <CheckSquare className="h-4 w-4 text-[#4F7DF3]" />
                  )}
                  <div>
                    <div className="text-sm font-medium">{ev.title}</div>
                    <div className="text-xs text-[var(--of-text-secondary)]">
                      {new Date(ev.date).toLocaleString()}
                    </div>
                  </div>
                </div>
                <Badge variant={ev.kind === "Meeting" ? "primary" : "secondary"}>
                  {ev.kind}
                </Badge>
              </Link>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}

