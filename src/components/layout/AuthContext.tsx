"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getSocket, disconnectSocket } from "@/lib/socket-client";

export interface CurrentUser {
  id: string;
  fullName: string;
  email: string;
  employeeCode: string;
  role: string;
  designation: string;
  availability: string;
  phone?: string | null;
  location?: string | null;
  department?: { id: string; name: string; color: string } | null;
  company: { id: string; name: string; slug: string };
  permissions: string[];
  unreadNotifications: number;
}

interface AuthContextValue {
  user: CurrentUser | null;
  loading: boolean;
  refreshUser: () => Promise<void>;
  updateAvailability: (availability: string) => Promise<void>;
  logout: () => Promise<void>;
  hasPerm: (perm: string) => boolean;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  loading: true,
  refreshUser: async () => {},
  updateAvailability: async () => {},
  logout: async () => {},
  hasPerm: () => false,
});

export function useAuth() {
  return useContext(AuthContext);
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  const refreshUser = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (res.status === 401) {
        setUser(null);
        router.push("/login");
        return;
      }
      if (res.ok) {
        const data = await res.json();
        setUser(data.user);
      }
    } catch {
      // ignore network error
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  useEffect(() => {
    if (!user) return;
    const socket = getSocket();
    const onNotification = () => {
      setUser((prev) =>
        prev
          ? { ...prev, unreadNotifications: prev.unreadNotifications + 1 }
          : prev
      );
    };
    socket.on("notification:new", onNotification);
    return () => {
      socket.off("notification:new", onNotification);
    };
  }, [user?.id]);

  const updateAvailability = async (availability: string) => {
    const res = await fetch("/api/auth/me", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ availability }),
    });
    if (res.ok) {
      setUser((prev) => (prev ? { ...prev, availability } : prev));
      getSocket().emit("presence:update", availability);
    }
  };

  const logout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    disconnectSocket();
    setUser(null);
    router.push("/login");
  };

  const hasPerm = (perm: string) => user?.permissions.includes(perm) ?? false;

  return (
    <AuthContext.Provider
      value={{ user, loading, refreshUser, updateAvailability, logout, hasPerm }}
    >
      {children}
    </AuthContext.Provider>
  );
}

