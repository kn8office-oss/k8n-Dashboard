"use client";

import React, { useEffect, useState } from "react";
import { Building2, Plus, Users } from "lucide-react";
import { Card, CardContent } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { useAuth } from "@/components/layout/AuthContext";
import { useToast } from "@/components/ui/Toast";

interface DeptItem {
  id: string;
  name: string;
  description?: string | null;
  color: string;
  _count: { users: number; channels: number };
}

export default function DepartmentsPage() {
  const { hasPerm } = useAuth();
  const { toast } = useToast();
  const [departments, setDepartments] = useState<DeptItem[]>([]);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [color, setColor] = useState("#6258E8");

  const load = async () => {
    const res = await fetch("/api/departments");
    if (res.ok) setDepartments((await res.json()).departments || []);
  };

  useEffect(() => {
    load();
  }, []);

  const createDept = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/departments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, description, color }),
    });
    if (res.ok) {
      toast({ title: "Department created" });
      setOpen(false);
      setName("");
      setDescription("");
      load();
    } else {
      const err = await res.json();
      toast({ title: "Error", description: err.error, type: "error" });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Departments</h1>
          <p className="text-sm text-[var(--of-text-secondary)]">
            Organizational structure and departmental teams
          </p>
        </div>
        {hasPerm("departments:manage") && (
          <Button onClick={() => setOpen(true)}>
            <Plus className="h-4 w-4" />
            New Department
          </Button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {departments.map((d) => (
          <Card key={d.id}>
            <CardContent className="space-y-3">
              <div className="flex items-center gap-3">
                <div
                  className="h-10 w-10 rounded-xl flex items-center justify-center text-white"
                  style={{ backgroundColor: d.color }}
                >
                  <Building2 className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-semibold">{d.name}</h3>
                  <p className="text-xs text-[var(--of-text-secondary)]">
                    {d.description || "Department unit"}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-4 text-xs text-[var(--of-text-secondary)] pt-2 border-t border-[var(--of-border)]">
                <span className="flex items-center gap-1">
                  <Users className="h-3.5 w-3.5" />
                  {d._count.users} employees
                </span>
                <span>{d._count.channels} channels</span>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title="Create Department">
        <form onSubmit={createDept} className="space-y-3">
          <div>
            <label className="block text-xs font-medium mb-1">Department Name</label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full h-9 px-3 rounded-xl border border-[var(--of-border)] bg-[var(--of-bg)] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Description</label>
            <input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full h-9 px-3 rounded-xl border border-[var(--of-border)] bg-[var(--of-bg)] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Accent Color</label>
            <input
              type="color"
              value={color}
              onChange={(e) => setColor(e.target.value)}
              className="h-9 w-16 rounded-lg border border-[var(--of-border)]"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Create</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

