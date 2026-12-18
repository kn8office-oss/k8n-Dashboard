"use client";

import React, { useEffect, useState } from "react";
import { Activity } from "lucide-react";
import { Card, CardContent, CardHeader } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";

export default function ActivityLogsPage() {
  const [logs, setLogs] = useState<
    {
      id: string;
      action: string;
      entityType: string;
      summary: string;
      createdAt: string;
      user?: { fullName: string; role: string } | null;
    }[]
  >([]);

  useEffect(() => {
    fetch("/api/admin")
      .then((r) => r.json())
      .then((d) => setLogs(d.activityLogs || []));
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Activity & Audit Logs</h1>
        <p className="text-sm text-[var(--of-text-secondary)]">
          Immutable audit trail of workspace actions and security events
        </p>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-[#6258E8]" />
            <h2 className="text-sm font-semibold">Recent Events ({logs.length})</h2>
          </div>
        </CardHeader>
        <CardContent className="divide-y divide-[var(--of-border)]">
          {logs.map((log) => (
            <div key={log.id} className="py-3 flex items-center justify-between gap-4 text-xs">
              <div>
                <div className="font-medium text-[var(--of-text)]">{log.summary}</div>
                <div className="text-[var(--of-text-secondary)] mt-0.5">
                  {new Date(log.createdAt).toLocaleString()} • {log.entityType}
                </div>
              </div>
              <Badge>{log.action}</Badge>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

