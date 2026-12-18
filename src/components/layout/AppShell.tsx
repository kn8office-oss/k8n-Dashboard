"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  UserCheck,
  MessageSquare,
  Hash,
  Video,
  Phone,
  Contact,
  CheckSquare,
  ClipboardList,
  FolderKanban,
  Calendar as CalendarIcon,
  FolderOpen,
  FileText,
  StickyNote,
  Users,
  Building2,
  Clock,
  Timer,
  BarChart3,
  FileBarChart,
  Activity,
  Settings,
  Shield,
  CreditCard,
  Plug,
  Search,
  Bell,
  Plus,
  Sparkles,
  Sun,
  Moon,
  ChevronLeft,
  ChevronRight,
  Menu,
  LogOut,
  X,
  Send,
} from "lucide-react";
import { useAuth } from "./AuthContext";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Modal } from "@/components/ui/Modal";
import { cn, formatRelativeTime } from "@/lib/utils";
import { useToast } from "@/components/ui/Toast";

interface NavGroup {
  label: string;
  items: {
    label: string;
    href: string;
    icon: React.ComponentType<{ className?: string }>;
    perm?: string;
  }[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: "HOME",
    items: [
      { label: "Home", href: "/overview", icon: LayoutDashboard },
      { label: "My Work", href: "/my-dashboard", icon: UserCheck },
    ],
  },
  {
    label: "CHAT & MEETINGS",
    items: [
      { label: "Direct Chats", href: "/chats", icon: MessageSquare },
      { label: "Team Channels", href: "/channels", icon: Hash },
      { label: "Meetings & Calls", href: "/meetings", icon: Video },
    ],
  },
  {
    label: "TASKS & PROJECTS",
    items: [
      { label: "Tasks", href: "/tasks", icon: CheckSquare },
      { label: "Projects", href: "/projects", icon: FolderKanban },
      { label: "Calendar", href: "/calendar", icon: CalendarIcon },
    ],
  },
  {
    label: "FILES & DOCS",
    items: [
      { label: "Files", href: "/files", icon: FolderOpen },
      { label: "Docs & Notes", href: "/documents", icon: FileText },
    ],
  },
  {
    label: "TEAM & TIME",
    items: [
      { label: "Team", href: "/team", icon: Users },
      { label: "Departments", href: "/departments", icon: Building2 },
      { label: "Attendance", href: "/attendance", icon: Clock },
      { label: "Timesheets", href: "/timesheets", icon: Timer },
    ],
  },
  {
    label: "REPORTS & ADMIN",
    items: [
      { label: "Analytics", href: "/analytics", icon: BarChart3, perm: "analytics:read" },
      { label: "Activity", href: "/activity-logs", icon: Activity, perm: "audit:read" },
      { label: "Settings", href: "/admin", icon: Settings, perm: "company:manage" },
    ],
  },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, loading, updateAvailability, logout, refreshUser, hasPerm } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const { toast } = useToast();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(false);

  // Self-service profile modal
  const [profileOpen, setProfileOpen] = useState(false);
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileForm, setProfileForm] = useState({
    fullName: "",
    phone: "",
    location: "",
    newPassword: "",
  });

  // Global search
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<
    { type: string; id: string; title: string; subtitle: string; href: string }[]
  >([]);
  const [searchOpen, setSearchOpen] = useState(false);

  // Notifications dropdown
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<
    { id: string; title: string; body: string; isRead: boolean; createdAt: string; link?: string }[]
  >([]);

  // Quick create menu
  const [quickOpen, setQuickOpen] = useState(false);

  // Right contextual AI Assistant panel
  const [aiOpen, setAiOpen] = useState(false);
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiMessages, setAiMessages] = useState<{ role: "user" | "assistant"; text: string }[]>([
    {
      role: "assistant",
      text: "Hi! I'm the OfficeFlow Assistant. Ask me about your pending tasks, active projects, or upcoming meetings.",
    },
  ]);
  const [aiLoading, setAiLoading] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem("officeflow_theme");
    if (saved === "dark") {
      setDarkMode(true);
      document.documentElement.classList.add("dark");
    }
  }, []);

  const toggleTheme = () => {
    const next = !darkMode;
    setDarkMode(next);
    document.documentElement.classList.toggle("dark", next);
    localStorage.setItem("officeflow_theme", next ? "dark" : "light");
  };

  useEffect(() => {
    if (searchQuery.trim().length < 2) {
      setSearchResults([]);
      return;
    }
    const timer = setTimeout(async () => {
      const res = await fetch(`/api/search?q=${encodeURIComponent(searchQuery)}`);
      if (res.ok) {
        const data = await res.json();
        setSearchResults(data.results || []);
      }
    }, 200);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const loadNotifications = async () => {
    const res = await fetch("/api/notifications");
    if (res.ok) {
      const data = await res.json();
      setNotifications(data.notifications || []);
    }
  };

  const markAllRead = async () => {
    await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ markAllRead: true }),
    });
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    await refreshUser();
  };

  const askAi = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!aiPrompt.trim() || aiLoading) return;
    const q = aiPrompt.trim();
    setAiPrompt("");
    setAiMessages((prev) => [...prev, { role: "user", text: q }]);
    setAiLoading(true);
    try {
      const res = await fetch("/api/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: q }),
      });
      const data = await res.json();
      setAiMessages((prev) => [
        ...prev,
        { role: "assistant", text: data.reply || data.error || "No response" },
      ]);
    } finally {
      setAiLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--of-bg)]">
        <div className="flex flex-col items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-[#6258E8] animate-pulse flex items-center justify-center text-white font-bold">
            OF
          </div>
          <p className="text-sm text-[var(--of-text-secondary)]">Loading OfficeFlow workspace...</p>
        </div>
      </div>
    );
  }

  if (!user) return null;

  const SidebarContent = () => (
    <div className="flex flex-col h-full">
      {/* Brand */}
      <div className="h-16 flex items-center justify-between px-4 border-b border-[var(--of-border)] shrink-0">
        <Link href="/overview" className="flex items-center gap-2.5 min-w-0">
          <div className="h-9 w-9 rounded-xl bg-white border border-[var(--of-border)] flex items-center justify-center overflow-hidden shrink-0 shadow-sm p-0.5">
            <img
              src="/k8native-logo.jpg"
              alt="K8Native"
              className="h-full w-full object-contain"
            />
          </div>
          {!collapsed && (
            <div className="min-w-0">
              <div className="font-bold text-sm tracking-tight text-[var(--of-text)] truncate">
                OfficeFlow
              </div>
              <div className="text-[11px] text-[var(--of-text-secondary)] truncate">
                {user.company.name}
              </div>
            </div>
          )}
        </Link>
        <button
          onClick={() => setCollapsed(!collapsed)}
          className="hidden lg:flex h-7 w-7 items-center justify-center rounded-lg text-[var(--of-text-secondary)] hover:bg-[var(--of-surface-muted)]"
          title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
        </button>
      </div>

      {/* Nav groups */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {NAV_GROUPS.map((group) => {
          const visibleItems = group.items.filter(
            (item) => !item.perm || hasPerm(item.perm)
          );
          if (visibleItems.length === 0) return null;
          return (
            <div key={group.label}>
              {!collapsed && (
                <div className="px-2.5 mb-1.5 text-[10px] font-semibold tracking-wider text-[var(--of-text-secondary)] uppercase">
                  {group.label}
                </div>
              )}
              <div className="space-y-0.5">
                {visibleItems.map((item) => {
                  const baseHref = item.href.split("?")[0];
                  const active =
                    pathname === baseHref && !item.href.includes("?");
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.label}
                      href={item.href}
                      onClick={() => setMobileOpen(false)}
                      title={collapsed ? item.label : undefined}
                      className={cn(
                        "flex items-center gap-3 rounded-xl px-2.5 py-2 text-[13px] font-medium transition-colors",
                        active
                          ? "bg-[#6258E8]/10 text-[#6258E8]"
                          : "text-[var(--of-text-secondary)] hover:bg-[var(--of-surface-muted)] hover:text-[var(--of-text)]"
                      )}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      {!collapsed && <span className="truncate">{item.label}</span>}
                    </Link>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>

      {/* Bottom user status card */}
      {!collapsed && (
        <div className="p-3 border-t border-[var(--of-border)] shrink-0">
          <div className="flex items-center gap-2.5 rounded-xl bg-[var(--of-surface-muted)] p-2.5">
            <button
              type="button"
              onClick={() => {
                setProfileForm({
                  fullName: user.fullName,
                  phone: user.phone || "",
                  location: user.location || "",
                  newPassword: "",
                });
                setProfileOpen(true);
              }}
              title="Edit my profile & password"
              className="flex items-center gap-2.5 flex-1 min-w-0 text-left hover:opacity-80"
            >
              <Avatar name={user.fullName} availability={user.availability} size="sm" />
              <div className="flex-1 min-w-0">
                <div className="text-xs font-semibold truncate">{user.fullName}</div>
                <div className="text-[11px] text-[var(--of-text-secondary)] truncate">
                  My Profile • {user.role.replace("_", " ")}
                </div>
              </div>
            </button>
            <button
              onClick={logout}
              title="Sign out"
              className="p-1.5 rounded-lg text-[var(--of-text-secondary)] hover:text-[#E85D75] hover:bg-[var(--of-surface)]"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[var(--of-bg)] text-[var(--of-text)]">
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          "hidden lg:flex flex-col fixed inset-y-0 left-0 z-30 border-r border-[var(--of-border)] bg-[var(--of-surface)] transition-all duration-200",
          collapsed ? "w-[72px]" : "w-64"
        )}
      >
        <SidebarContent />
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/40"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative w-64 max-w-[80vw] bg-[var(--of-surface)] h-full z-10 border-r border-[var(--of-border)]">
            <SidebarContent />
          </aside>
        </div>
      )}

      {/* Main Content Wrapper */}
      <div
        className={cn(
          "flex-1 flex flex-col min-w-0 transition-all duration-200",
          collapsed ? "lg:pl-[72px]" : "lg:pl-64"
        )}
      >
        {/* Top Navigation */}
        <header className="sticky top-0 z-20 h-16 border-b border-[var(--of-border)] bg-[var(--of-surface)]/95 backdrop-blur px-4 lg:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 flex-1 max-w-xl">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-xl hover:bg-[var(--of-surface-muted)]"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>

            {/* Global Search */}
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--of-text-secondary)]" />
              <input
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setSearchOpen(true);
                }}
                onFocus={() => setSearchOpen(true)}
                placeholder="Search tasks, projects, employees, channels..."
                className="w-full h-9 pl-9 pr-4 rounded-xl border border-[var(--of-border)] bg-[var(--of-bg)] text-sm focus:outline-none focus:ring-2 focus:ring-[#6258E8]/30"
              />
              {searchOpen && searchResults.length > 0 && (
                <div className="absolute left-0 right-0 mt-1.5 rounded-xl border border-[var(--of-border)] bg-[var(--of-surface)] shadow-xl p-1.5 z-50 max-h-80 overflow-y-auto">
                  {searchResults.map((r) => (
                    <button
                      key={`${r.type}-${r.id}`}
                      onClick={() => {
                        setSearchOpen(false);
                        setSearchQuery("");
                        router.push(r.href);
                      }}
                      className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-left hover:bg-[var(--of-surface-muted)]"
                    >
                      <div>
                        <div className="text-sm font-medium">{r.title}</div>
                        <div className="text-xs text-[var(--of-text-secondary)]">
                          {r.subtitle}
                        </div>
                      </div>
                      <Badge variant="primary">{r.type}</Badge>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Quick Create */}
            <div className="relative">
              <Button
                size="sm"
                onClick={() => setQuickOpen(!quickOpen)}
                className="hidden sm:inline-flex"
              >
                <Plus className="h-4 w-4" />
                Quick Create
              </Button>
              {quickOpen && (
                <div className="absolute right-0 mt-1.5 w-48 rounded-xl border border-[var(--of-border)] bg-[var(--of-surface)] shadow-xl p-1.5 z-50">
                  {[
                    { label: "New Task", href: "/tasks?new=1" },
                    { label: "New Project", href: "/projects?new=1" },
                    { label: "Schedule Meeting", href: "/meetings?new=1" },
                    { label: "New Document", href: "/documents?new=1" },
                  ].map((q) => (
                    <button
                      key={q.label}
                      onClick={() => {
                        setQuickOpen(false);
                        router.push(q.href);
                      }}
                      className="w-full text-left px-3 py-2 text-sm rounded-lg hover:bg-[var(--of-surface-muted)]"
                    >
                      {q.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* AI Assistant Toggle */}
            <Button
              variant="outline"
              size="sm"
              onClick={() => setAiOpen(!aiOpen)}
              title="OfficeFlow AI Assistant"
            >
              <Sparkles className="h-4 w-4 text-[#6258E8]" />
              <span className="hidden md:inline">AI Assistant</span>
            </Button>

            {/* Theme Toggle */}
            <button
              onClick={toggleTheme}
              className="h-9 w-9 flex items-center justify-center rounded-xl border border-[var(--of-border)] hover:bg-[var(--of-surface-muted)]"
              title="Toggle theme"
            >
              {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            {/* Notifications */}
            <div className="relative">
              <button
                onClick={() => {
                  const next = !notifOpen;
                  setNotifOpen(next);
                  if (next) loadNotifications();
                }}
                className="relative h-9 w-9 flex items-center justify-center rounded-xl border border-[var(--of-border)] hover:bg-[var(--of-surface-muted)]"
                aria-label="Notifications"
              >
                <Bell className="h-4 w-4" />
                {user.unreadNotifications > 0 && (
                  <span className="absolute -top-1 -right-1 h-4 min-w-4 px-1 rounded-full bg-[#E85D75] text-white text-[10px] font-bold flex items-center justify-center">
                    {user.unreadNotifications}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 rounded-2xl border border-[var(--of-border)] bg-[var(--of-surface)] shadow-xl z-50 overflow-hidden">
                  <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--of-border)]">
                    <span className="text-sm font-semibold">Notifications</span>
                    <button
                      onClick={markAllRead}
                      className="text-xs text-[#6258E8] hover:underline"
                    >
                      Mark all read
                    </button>
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-[var(--of-border)]">
                    {notifications.length === 0 ? (
                      <div className="p-6 text-center text-xs text-[var(--of-text-secondary)]">
                        No notifications yet.
                      </div>
                    ) : (
                      notifications.map((n) => (
                        <div
                          key={n.id}
                          onClick={() => {
                            setNotifOpen(false);
                            if (n.link) router.push(n.link);
                          }}
                          className={cn(
                            "p-3.5 cursor-pointer hover:bg-[var(--of-surface-muted)]",
                            !n.isRead && "bg-[#6258E8]/5"
                          )}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold">{n.title}</span>
                            <span className="text-[10px] text-[var(--of-text-secondary)]">
                              {formatRelativeTime(n.createdAt)}
                            </span>
                          </div>
                          <p className="text-xs text-[var(--of-text-secondary)] mt-0.5">
                            {n.body}
                          </p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Availability selector */}
            <select
              value={user.availability}
              onChange={(e) => {
                updateAvailability(e.target.value);
                toast({
                  title: "Status updated",
                  description: `Availability set to ${e.target.value.replace("_", " ")}`,
                });
              }}
              aria-label="Availability status"
              className="h-9 max-w-[108px] sm:max-w-none rounded-xl border border-[var(--of-border)] bg-[var(--of-surface)] px-2 sm:px-2.5 text-xs font-medium focus:outline-none"
            >
              <option value="ONLINE">● Online</option>
              <option value="BUSY">● Busy</option>
              <option value="IN_MEETING">● In Meeting</option>
              <option value="AWAY">● Away</option>
              <option value="OFFLINE">● Offline</option>
            </select>
          </div>
        </header>

        {/* Main + Optional Right AI Contextual Panel */}
        <div className="flex-1 flex min-w-0">
          <main className="flex-1 min-w-0 p-4 lg:p-6">{children}</main>

          {aiOpen && (
            <aside className="w-80 xl:w-96 border-l border-[var(--of-border)] bg-[var(--of-surface)] flex flex-col h-[calc(100vh-4rem)] sticky top-16 shrink-0">
              <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--of-border)]">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-[#6258E8]" />
                  <span className="text-sm font-semibold">AI Office Assistant</span>
                </div>
                <button
                  onClick={() => setAiOpen(false)}
                  className="p-1 rounded-lg hover:bg-[var(--of-surface-muted)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto p-4 space-y-3">
                {aiMessages.map((m, idx) => (
                  <div
                    key={idx}
                    className={cn(
                      "rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-wrap",
                      m.role === "user"
                        ? "bg-[#6258E8] text-white ml-6"
                        : "bg-[var(--of-surface-muted)] text-[var(--of-text)] mr-4"
                    )}
                  >
                    {m.text}
                  </div>
                ))}
                {aiLoading && (
                  <div className="text-xs text-[var(--of-text-secondary)]">Thinking...</div>
                )}
              </div>
              <form
                onSubmit={askAi}
                className="p-3 border-t border-[var(--of-border)] flex items-center gap-2"
              >
                <input
                  value={aiPrompt}
                  onChange={(e) => setAiPrompt(e.target.value)}
                  placeholder="Ask about tasks, projects..."
                  className="flex-1 h-9 px-3 rounded-xl border border-[var(--of-border)] bg-[var(--of-bg)] text-xs focus:outline-none"
                />
                <Button type="submit" size="sm" disabled={aiLoading}>
                  <Send className="h-3.5 w-3.5" />
                </Button>
              </form>
            </aside>
          )}
        </div>
      </div>

      {/* Self-Service My Profile & Password Modal */}
      <Modal
        open={profileOpen}
        onClose={() => setProfileOpen(false)}
        title="My Profile & Password"
        description={user.email}
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (profileSaving) return;
            if (
              profileForm.newPassword.trim().length > 0 &&
              profileForm.newPassword.trim().length < 6
            ) {
              toast({
                title: "Password too short",
                description: "Password must be at least 6 characters.",
                type: "error",
              });
              return;
            }
            setProfileSaving(true);
            try {
              const res = await fetch("/api/auth/me", {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(profileForm),
              });
              if (res.ok) {
                await refreshUser();
                toast({ title: "Profile updated" });
                setProfileOpen(false);
              }
            } finally {
              setProfileSaving(false);
            }
          }}
          className="space-y-3"
        >
          <div>
            <label className="block text-xs font-medium mb-1">Full Name</label>
            <input
              required
              value={profileForm.fullName}
              onChange={(e) =>
                setProfileForm({ ...profileForm, fullName: e.target.value })
              }
              className="w-full h-9 px-3 rounded-xl border border-[var(--of-border)] bg-[var(--of-bg)] text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Phone (optional)</label>
              <input
                value={profileForm.phone}
                onChange={(e) =>
                  setProfileForm({ ...profileForm, phone: e.target.value })
                }
                className="w-full h-9 px-3 rounded-xl border border-[var(--of-border)] bg-[var(--of-bg)] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Location (optional)</label>
              <input
                value={profileForm.location}
                onChange={(e) =>
                  setProfileForm({ ...profileForm, location: e.target.value })
                }
                className="w-full h-9 px-3 rounded-xl border border-[var(--of-border)] bg-[var(--of-bg)] text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">
              Change My Password (leave blank to keep current)
            </label>
            <input
              type="text"
              value={profileForm.newPassword}
              onChange={(e) =>
                setProfileForm({ ...profileForm, newPassword: e.target.value })
              }
              placeholder="New password (min 6 chars)"
              className="w-full h-9 px-3 rounded-xl border border-[var(--of-border)] bg-[var(--of-bg)] text-sm"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setProfileOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={profileSaving}>
              {profileSaving ? "Saving..." : "Save Profile"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

