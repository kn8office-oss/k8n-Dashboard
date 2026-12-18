"use client";

import React, { useEffect, useState } from "react";
import { Video, Plus, Calendar, Copy } from "lucide-react";
import { Card, CardContent } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Modal } from "@/components/ui/Modal";
import { WebRtcRoom } from "@/components/meetings/WebRtcRoom";
import { useToast } from "@/components/ui/Toast";

interface MeetingItem {
  id: string;
  title: string;
  description?: string | null;
  roomCode: string;
  type: string;
  status: string;
  startTime: string;
  endTime: string;
  notes?: string | null;
  organizer: { fullName: string };
  participants: { user: { id: string; fullName: string } }[];
}

export default function MeetingsPage() {
  const { toast } = useToast();
  const [meetings, setMeetings] = useState<MeetingItem[]>([]);
  const [users, setUsers] = useState<{ id: string; fullName: string }[]>([]);
  const [activeMeeting, setActiveMeeting] = useState<MeetingItem | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [notesMeeting, setNotesMeeting] = useState<MeetingItem | null>(null);
  const [notesText, setNotesText] = useState("");

  const [form, setForm] = useState({
    title: "",
    description: "",
    startTime: "",
    participantIds: [] as string[],
  });

  const load = async () => {
    const [mRes, uRes] = await Promise.all([fetch("/api/meetings"), fetch("/api/users")]);
    if (mRes.ok) {
      const list = (await mRes.json()).meetings || [];
      setMeetings(list);
      const urlParams = new URLSearchParams(window.location.search);
      const joinCode = urlParams.get("join");
      if (joinCode) {
        const found = list.find((m: MeetingItem) => m.roomCode === joinCode);
        if (found) setActiveMeeting(found);
      }
    }
    if (uRes.ok) setUsers((await uRes.json()).users || []);
  };

  useEffect(() => {
    load();
  }, []);

  const createMeeting = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/meetings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        type: "VIDEO",
        startTime: form.startTime || undefined,
      }),
    });
    if (res.ok) {
      toast({ title: "Meeting scheduled" });
      setCreateOpen(false);
      setForm({ title: "", description: "", startTime: "", participantIds: [] });
      load();
    }
  };

  const startInstantMeeting = async () => {
    const res = await fetch("/api/meetings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: "Instant Team Huddle",
        type: "INSTANT",
      }),
    });
    if (res.ok) {
      const { meeting } = await res.json();
      setActiveMeeting(meeting);
      load();
    }
  };

  const saveNotes = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!notesMeeting) return;
    await fetch(`/api/meetings/${notesMeeting.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ notes: notesText }),
    });
    toast({ title: "Meeting notes saved" });
    setNotesMeeting(null);
    load();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Meetings & Video Calls</h1>
          <p className="text-sm text-[var(--of-text-secondary)]">
            Schedule meetings or launch instant WebRTC video & screen sharing calls
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="secondary" onClick={startInstantMeeting}>
            <Video className="h-4 w-4" />
            Instant Meeting
          </Button>
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" />
            Schedule Meeting
          </Button>
        </div>
      </div>

      {activeMeeting && (
        <WebRtcRoom
          roomCode={activeMeeting.roomCode}
          title={activeMeeting.title}
          onLeave={() => setActiveMeeting(null)}
        />
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {meetings.map((m) => (
          <Card key={m.id}>
            <CardContent className="space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold">{m.title}</h3>
                  <p className="text-xs text-[var(--of-text-secondary)]">
                    Host: {m.organizer.fullName}
                  </p>
                </div>
                <Badge variant={m.status === "LIVE" ? "success" : "primary"}>
                  {m.status}
                </Badge>
              </div>
              {m.description && (
                <p className="text-xs text-[var(--of-text-secondary)]">{m.description}</p>
              )}
              <div className="flex items-center gap-2 text-xs text-[var(--of-text-secondary)]">
                <Calendar className="h-3.5 w-3.5" />
                {new Date(m.startTime).toLocaleString()}
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-[var(--of-border)]">
                <div className="flex items-center gap-1.5">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      navigator.clipboard.writeText(m.roomCode);
                      toast({ title: "Room code copied", description: m.roomCode });
                    }}
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setNotesMeeting(m);
                      setNotesText(m.notes || "");
                    }}
                  >
                    Notes
                  </Button>
                </div>
                <Button size="sm" onClick={() => setActiveMeeting(m)}>
                  Join Call
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Schedule Meeting">
        <form onSubmit={createMeeting} className="space-y-3.5">
          <div>
            <label className="block text-xs font-medium mb-1">Meeting Title</label>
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
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full p-3 rounded-xl border border-[var(--of-border)] bg-[var(--of-bg)] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Start Time</label>
            <input
              type="datetime-local"
              value={form.startTime}
              onChange={(e) => setForm({ ...form, startTime: e.target.value })}
              className="w-full h-9 px-3 rounded-xl border border-[var(--of-border)] bg-[var(--of-bg)] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Invite Team Members</label>
            <div className="max-h-32 overflow-y-auto rounded-xl border border-[var(--of-border)] p-2 space-y-1">
              {users.map((u) => (
                <label key={u.id} className="flex items-center gap-2 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.participantIds.includes(u.id)}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        participantIds: e.target.checked
                          ? [...prev.participantIds, u.id]
                          : prev.participantIds.filter((id) => id !== u.id),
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
            <Button type="submit">Schedule</Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={!!notesMeeting}
        onClose={() => setNotesMeeting(null)}
        title={`Meeting Notes: ${notesMeeting?.title || ""}`}
      >
        <form onSubmit={saveNotes} className="space-y-3">
          <textarea
            rows={6}
            value={notesText}
            onChange={(e) => setNotesText(e.target.value)}
            placeholder="Record decisions, summary, and action items..."
            className="w-full p-3 rounded-xl border border-[var(--of-border)] bg-[var(--of-bg)] text-sm"
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setNotesMeeting(null)}>
              Cancel
            </Button>
            <Button type="submit">Save Notes</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

