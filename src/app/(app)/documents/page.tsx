"use client";

import React, { useEffect, useState } from "react";
import { FileText, Plus, Pin, Save } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { useToast } from "@/components/ui/Toast";

interface DocItem {
  id: string;
  title: string;
  content: string;
  folder: string;
  isPinned: boolean;
  updatedAt: string;
  author: { fullName: string };
}

export default function DocumentsPage() {
  const { toast } = useToast();
  const [docs, setDocs] = useState<DocItem[]>([]);
  const [active, setActive] = useState<DocItem | null>(null);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");

  const load = async () => {
    const res = await fetch("/api/documents");
    if (res.ok) {
      const list = (await res.json()).documents || [];
      setDocs(list);
      if (!active && list.length > 0) {
        setActive(list[0]);
        setTitle(list[0].title);
        setContent(list[0].content);
      }
    }
  };

  useEffect(() => {
    load();
  }, []);

  const createDoc = async () => {
    const res = await fetch("/api/documents", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: "Untitled Document",
        content: "# New Document\n\nStart writing...",
      }),
    });
    if (res.ok) {
      const { document } = await res.json();
      setDocs((prev) => [document, ...prev]);
      setActive(document);
      setTitle(document.title);
      setContent(document.content);
    }
  };

  const saveDoc = async () => {
    if (!active) return;
    const res = await fetch("/api/documents", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: active.id, title, content }),
    });
    if (res.ok) {
      toast({ title: "Document saved" });
      load();
    }
  };

  return (
    <div className="h-[calc(100vh-7rem)] grid grid-cols-1 lg:grid-cols-4 gap-4">
      <Card className="lg:col-span-1 flex flex-col overflow-hidden">
        <div className="p-3.5 border-b border-[var(--of-border)] flex items-center justify-between">
          <span className="text-sm font-semibold">Documents</span>
          <Button size="sm" onClick={createDoc}>
            <Plus className="h-3.5 w-3.5" />
          </Button>
        </div>
        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {docs.map((d) => (
            <button
              key={d.id}
              onClick={() => {
                setActive(d);
                setTitle(d.title);
                setContent(d.content);
              }}
              className={`w-full text-left p-2.5 rounded-xl text-xs transition-colors ${
                active?.id === d.id
                  ? "bg-[#6258E8]/10 text-[#6258E8]"
                  : "hover:bg-[var(--of-surface-muted)]"
              }`}
            >
              <div className="flex items-center justify-between gap-1 font-semibold">
                <span className="truncate flex items-center gap-1.5">
                  <FileText className="h-3.5 w-3.5 shrink-0" />
                  {d.title}
                </span>
                {d.isPinned && <Pin className="h-3 w-3 shrink-0" />}
              </div>
              <div className="text-[11px] text-[var(--of-text-secondary)] mt-0.5">
                {d.author.fullName} • {d.folder}
              </div>
            </button>
          ))}
        </div>
      </Card>

      <Card className="lg:col-span-3 flex flex-col overflow-hidden">
        {active ? (
          <>
            <div className="p-4 border-b border-[var(--of-border)] flex items-center justify-between gap-3">
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="text-lg font-bold bg-transparent focus:outline-none flex-1"
              />
              <Badge>{active.folder}</Badge>
              <Button size="sm" onClick={saveDoc}>
                <Save className="h-3.5 w-3.5" />
                Save
              </Button>
            </div>
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              className="flex-1 p-5 bg-transparent text-sm leading-relaxed resize-none focus:outline-none font-mono"
            />
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center text-sm text-[var(--of-text-secondary)]">
            Select or create a document to start collaborating.
          </div>
        )}
      </Card>
    </div>
  );
}

