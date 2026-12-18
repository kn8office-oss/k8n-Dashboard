"use client";

import React, { useEffect, useState } from "react";
import { Phone, Video } from "lucide-react";
import { Card, CardContent } from "@/components/ui/Card";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { WebRtcRoom } from "@/components/meetings/WebRtcRoom";

export default function CallsPage() {
  const [users, setUsers] = useState<
    { id: string; fullName: string; designation: string; availability: string }[]
  >([]);
  const [activeCall, setActiveCall] = useState<{ roomCode: string; title: string } | null>(
    null
  );

  useEffect(() => {
    fetch("/api/users").then((r) => r.json()).then((d) => setUsers(d.users || []));
  }, []);

  const startCall = async (targetName: string, mode: "AUDIO" | "VIDEO") => {
    const res = await fetch("/api/meetings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: `${mode === "VIDEO" ? "Video" : "Voice"} Call with ${targetName}`,
        type: mode,
      }),
    });
    if (res.ok) {
      const { meeting } = await res.json();
      setActiveCall({ roomCode: meeting.roomCode, title: meeting.title });
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Voice & Video Calls</h1>
        <p className="text-sm text-[var(--of-text-secondary)]">
          Start a direct WebRTC voice or video call with any colleague
        </p>
      </div>

      {activeCall && (
        <WebRtcRoom
          roomCode={activeCall.roomCode}
          title={activeCall.title}
          onLeave={() => setActiveCall(null)}
        />
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {users.map((u) => (
          <Card key={u.id}>
            <CardContent className="flex items-center justify-between gap-3 p-4">
              <div className="flex items-center gap-3 min-w-0">
                <Avatar name={u.fullName} availability={u.availability} />
                <div className="min-w-0">
                  <div className="text-sm font-semibold truncate">{u.fullName}</div>
                  <div className="text-xs text-[var(--of-text-secondary)] truncate">
                    {u.designation}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => startCall(u.fullName, "AUDIO")}
                  title="Voice Call"
                >
                  <Phone className="h-3.5 w-3.5" />
                </Button>
                <Button
                  size="sm"
                  onClick={() => startCall(u.fullName, "VIDEO")}
                  title="Video Call"
                >
                  <Video className="h-3.5 w-3.5" />
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

