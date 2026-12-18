"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { useToast } from "@/components/ui/Toast";

export default function LoginPage() {
  const router = useRouter();
  const { toast } = useToast();
  const [email, setEmail] = useState("admin@k8native.io");
  const [password, setPassword] = useState("Password123!");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Sign in failed");
        return;
      }
      toast({
        title: "Welcome back!",
        description: `Signed in to ${data.user.companyName}`,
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
          <div className="mx-auto inline-flex items-center justify-center rounded-2xl bg-white p-3 shadow-sm border border-[var(--of-border)]">
            <img
              src="/k8native-logo.jpg"
              alt="K8Native Innovations Private Limited"
              className="h-20 w-auto object-contain"
            />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-[var(--of-text)]">
              Sign in to OfficeFlow
            </h1>
            <p className="text-sm text-[var(--of-text-secondary)]">
              K8Native Innovations Private Limited • Connect. Collaborate. Monitor.
            </p>
          </div>
        </div>

        <Card>
          <CardContent className="space-y-4">
            {error && (
              <div className="rounded-xl bg-[#E85D75]/10 border border-[#E85D75]/30 px-3.5 py-2.5 text-xs text-[#E85D75] font-medium">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[var(--of-text-secondary)] mb-1.5">
                  Work Email
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full h-10 px-3.5 rounded-xl border border-[var(--of-border)] bg-[var(--of-bg)] text-sm focus:outline-none focus:ring-2 focus:ring-[#6258E8]/30"
                  placeholder="name@k8native.io"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--of-text-secondary)] mb-1.5">
                  Password
                </label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full h-10 px-3.5 rounded-xl border border-[var(--of-border)] bg-[var(--of-bg)] text-sm focus:outline-none focus:ring-2 focus:ring-[#6258E8]/30"
                />
              </div>

              <Button type="submit" className="w-full" size="lg" disabled={loading}>
                {loading ? "Signing in..." : "Sign In"}
              </Button>
            </form>

            <div className="text-center pt-1">
              <button
                type="button"
                onClick={() =>
                  toast({
                    title: "Password Reset",
                    description:
                      "Contact your Company Admin to view or reset your password in Team → Edit.",
                    type: "info",
                  })
                }
                className="text-xs text-[var(--of-text-secondary)] hover:text-[#6258E8]"
              >
                Forgot your password?
              </button>
            </div>
          </CardContent>
        </Card>

        <p className="text-center text-xs text-[var(--of-text-secondary)]">
          Starting a new organization?{" "}
          <Link href="/register" className="text-[#6258E8] font-semibold hover:underline">
            Create a company workspace
          </Link>
        </p>
      </div>
    </div>
  );
}
