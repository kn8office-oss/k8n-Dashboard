"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { useToast } from "@/components/ui/Toast";

export default function RegisterCompanyPage() {
  const router = useRouter();
  const { toast } = useToast();
  const [form, setForm] = useState({
    companyName: "",
    industry: "Software & SaaS",
    fullName: "",
    email: "",
    password: "",
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/register-company", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Registration failed");
        return;
      }
      toast({
        title: "Workspace created!",
        description: `Welcome to ${data.user.companyName}`,
      });
      router.push("/overview");
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[var(--of-bg)] p-4">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-3">
          <div className="mx-auto inline-flex items-center justify-center rounded-2xl bg-white p-2.5 shadow-sm border border-[var(--of-border)]">
            <img
              src="/k8native-logo.jpg"
              alt="K8Native Innovations Private Limited"
              className="h-16 w-auto object-contain"
            />
          </div>
          <h1 className="text-2xl font-bold tracking-tight">
            Create your OfficeFlow Workspace
          </h1>
          <p className="text-sm text-[var(--of-text-secondary)]">
            Isolated multi-tenant SaaS workspace in seconds
          </p>
        </div>

        <Card>
          <CardContent className="space-y-4">
            {error && (
              <div className="rounded-xl bg-[#E85D75]/10 border border-[#E85D75]/30 px-3.5 py-2.5 text-xs text-[#E85D75] font-medium">
                {error}
              </div>
            )}
            <form onSubmit={handleSubmit} className="space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-[var(--of-text-secondary)] mb-1">
                  Company Name
                </label>
                <input
                  required
                  value={form.companyName}
                  onChange={(e) => setForm({ ...form, companyName: e.target.value })}
                  placeholder="e.g. Nova Robotics"
                  className="w-full h-10 px-3.5 rounded-xl border border-[var(--of-border)] bg-[var(--of-bg)] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[var(--of-text-secondary)] mb-1">
                  Industry
                </label>
                <input
                  value={form.industry}
                  onChange={(e) => setForm({ ...form, industry: e.target.value })}
                  className="w-full h-10 px-3.5 rounded-xl border border-[var(--of-border)] bg-[var(--of-bg)] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[var(--of-text-secondary)] mb-1">
                  Your Full Name
                </label>
                <input
                  required
                  value={form.fullName}
                  onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                  placeholder="Jane Doe"
                  className="w-full h-10 px-3.5 rounded-xl border border-[var(--of-border)] bg-[var(--of-bg)] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[var(--of-text-secondary)] mb-1">
                  Admin Email
                </label>
                <input
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="jane@novarobotics.com"
                  className="w-full h-10 px-3.5 rounded-xl border border-[var(--of-border)] bg-[var(--of-bg)] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[var(--of-text-secondary)] mb-1">
                  Password (min 8 chars)
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  className="w-full h-10 px-3.5 rounded-xl border border-[var(--of-border)] bg-[var(--of-bg)] text-sm"
                />
              </div>

              <Button type="submit" className="w-full" size="lg" disabled={loading}>
                {loading ? "Creating workspace..." : "Create Workspace"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <p className="text-center text-xs text-[var(--of-text-secondary)]">
          Already have an account?{" "}
          <Link href="/login" className="text-[#6258E8] font-semibold hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}

