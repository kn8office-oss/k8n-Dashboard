"use client";

import React, { useEffect, useRef, useState } from "react";
import { Upload, Download, Trash2, FolderOpen, File, Search, Eye } from "lucide-react";
import { Card, CardContent } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { formatBytes } from "@/lib/utils";

interface FileRecord {
  id: string;
  name: string;
  folder: string;
  mimeType: string;
  size: number;
  version: number;
  createdAt: string;
  uploader: { fullName: string };
  project?: { name: string } | null;
}

export default function FilesPage() {
  const { toast } = useToast();
  const [files, setFiles] = useState<FileRecord[]>([]);
  const [folder, setFolder] = useState("All");
  const [search, setSearch] = useState("");
  const [previewFile, setPreviewFile] = useState<FileRecord | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const load = async () => {
    const res = await fetch("/api/files");
    if (res.ok) setFiles((await res.json()).files || []);
  };

  useEffect(() => {
    load();
  }, []);

  const uploadFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append("file", file);
    fd.append("folder", folder === "All" ? "Root" : folder);

    const res = await fetch("/api/files", { method: "POST", body: fd });
    if (res.ok) {
      toast({ title: "File uploaded", description: file.name });
      load();
    } else {
      const err = await res.json();
      toast({ title: "Upload failed", description: err.error, type: "error" });
    }
  };

  const deleteFile = async (id: string) => {
    const res = await fetch(`/api/files/${id}`, { method: "DELETE" });
    if (res.ok) {
      toast({ title: "File deleted" });
      load();
    }
  };

  const folders = ["All", "Root", "Design", "Engineering", "Finance", "HR"];
  const filtered = files.filter((f) => {
    if (folder !== "All" && f.folder !== folder) return false;
    if (search.trim() && !f.name.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Files & Storage</h1>
          <p className="text-sm text-[var(--of-text-secondary)]">
            Upload, organize, preview, and share workspace files
          </p>
        </div>
        <div>
          <input ref={inputRef} type="file" onChange={uploadFile} className="hidden" />
          <Button onClick={() => inputRef.current?.click()}>
            <Upload className="h-4 w-4" />
            Upload File
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {folders.map((f) => (
            <button
              key={f}
              onClick={() => setFolder(f)}
              className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-colors ${
                folder === f
                  ? "bg-[#6258E8] text-white"
                  : "bg-[var(--of-surface)] border border-[var(--of-border)] text-[var(--of-text-secondary)]"
              }`}
            >
              {f}
            </button>
          ))}
        </div>

        <div className="relative w-64">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[var(--of-text-secondary)]" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search files..."
            className="w-full h-9 pl-8 pr-3 rounded-xl border border-[var(--of-border)] bg-[var(--of-surface)] text-xs"
          />
        </div>
      </div>

      <Card>
        <CardContent className="p-0">
          {filtered.length === 0 ? (
            <div className="p-12 text-center space-y-2">
              <FolderOpen className="h-10 w-10 mx-auto text-[var(--of-text-secondary)] opacity-60" />
              <p className="text-sm font-medium">No files in this folder</p>
              <p className="text-xs text-[var(--of-text-secondary)]">
                Upload a file to share it with your workspace.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[var(--of-border)] text-xs text-[var(--of-text-secondary)]">
                  <tr>
                    <th className="p-3.5 font-medium">Name</th>
                    <th className="p-3.5 font-medium">Folder</th>
                    <th className="p-3.5 font-medium">Size</th>
                    <th className="p-3.5 font-medium">Uploaded By</th>
                    <th className="p-3.5 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--of-border)]">
                  {filtered.map((f) => (
                    <tr key={f.id} className="hover:bg-[var(--of-surface-muted)]">
                      <td className="p-3.5 flex items-center gap-2.5 font-medium">
                        <File className="h-4 w-4 text-[#6258E8]" />
                        {f.name}
                      </td>
                      <td className="p-3.5">
                        <Badge>{f.folder}</Badge>
                      </td>
                      <td className="p-3.5 text-xs text-[var(--of-text-secondary)]">
                        {formatBytes(f.size)}
                      </td>
                      <td className="p-3.5 text-xs text-[var(--of-text-secondary)]">
                        {f.uploader.fullName}
                      </td>
                      <td className="p-3.5 text-right space-x-1">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => setPreviewFile(f)}
                          title="Preview"
                        >
                          <Eye className="h-4 w-4" />
                        </Button>
                        <a
                          href={`/api/files/${f.id}`}
                          download={f.name}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg hover:bg-[var(--of-surface-muted)]"
                          title="Download"
                        >
                          <Download className="h-4 w-4" />
                        </a>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => deleteFile(f.id)}
                          title="Delete"
                        >
                          <Trash2 className="h-4 w-4 text-[#E85D75]" />
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <Modal
        open={!!previewFile}
        onClose={() => setPreviewFile(null)}
        title={previewFile?.name || "File Preview"}
        maxWidth="max-w-3xl"
      >
        {previewFile && (
          <div className="space-y-3">
            {previewFile.mimeType.startsWith("image/") ? (
              <img
                src={`/api/files/${previewFile.id}`}
                alt={previewFile.name}
                className="max-h-[60vh] mx-auto rounded-xl"
              />
            ) : (
              <iframe
                src={`/api/files/${previewFile.id}`}
                className="w-full h-[60vh] rounded-xl border border-[var(--of-border)]"
                title={previewFile.name}
              />
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}

