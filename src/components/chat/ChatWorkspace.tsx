"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Send,
  Plus,
  Hash,
  Search,
  Pin,
  Reply,
  CheckSquare,
  Paperclip,
  Trash2,
  Edit3,
  Smile,
  X,
} from "lucide-react";
import { useAuth } from "@/components/layout/AuthContext";
import { getSocket } from "@/lib/socket-client";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/utils";

interface ChatMessage {
  id: string;
  content: string;
  type: string;
  attachmentUrl?: string | null;
  attachmentName?: string | null;
  isPinned: boolean;
  isEdited: boolean;
  createdAt: string;
  sender: { id: string; fullName: string; designation: string; availability: string };
  parent?: { id: string; content: string; sender: { fullName: string } } | null;
  reactions: { id: string; emoji: string; userId: string }[];
  convertedTasks?: { id: string; title: string; status: string }[];
}

interface SidebarRoom {
  id: string;
  title: string;
  subtitle: string;
  availability?: string;
}

const EMOJIS = ["👍", "❤️", "🚀", "👀", "✅"];

export function ChatWorkspace({ mode }: { mode: "chats" | "channels" }) {
  const { user } = useAuth();
  const { toast } = useToast();

  const [rooms, setRooms] = useState<SidebarRoom[]>([]);
  const [activeRoomId, setActiveRoomId] = useState<string | null>(null);
  const [unreadCounts, setUnreadCounts] = useState<Record<string, number>>({});
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [users, setUsers] = useState<{ id: string; fullName: string; designation: string }[]>([]);
  const [projects, setProjects] = useState<{ id: string; name: string }[]>([]);

  const [text, setText] = useState("");
  const [searchQ, setSearchQ] = useState("");
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const [editingMsg, setEditingMsg] = useState<ChatMessage | null>(null);
  const [typingUsers, setTypingUsers] = useState<Record<string, string>>({});

  // Create conversation / channel modal
  const [createOpen, setCreateOpen] = useState(false);
  const [chatKind, setChatKind] = useState<"DIRECT" | "GROUP">("DIRECT");
  const [newName, setNewName] = useState("");
  const [newType, setNewType] = useState("PUBLIC");
  const [selectedMembers, setSelectedMembers] = useState<string[]>([]);

  // Convert Message to Task modal
  const [taskMsg, setTaskMsg] = useState<ChatMessage | null>(null);
  const [taskTitle, setTaskTitle] = useState("");
  const [taskProjectId, setTaskProjectId] = useState("");
  const [taskPriority, setTaskPriority] = useState("HIGH");
  const [taskAssigneeIds, setTaskAssigneeIds] = useState<string[]>([]);
  const [taskDueDate, setTaskDueDate] = useState("");

  const bottomRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const loadRooms = useCallback(async () => {
    const [uRes, pRes] = await Promise.all([fetch("/api/users"), fetch("/api/projects")]);
    if (uRes.ok) setUsers((await uRes.json()).users || []);
    if (pRes.ok) setProjects((await pRes.json()).projects || []);

    if (mode === "chats") {
      const res = await fetch("/api/chat/conversations");
      if (res.ok) {
        const data = await res.json();
        const mapped: SidebarRoom[] = (data.conversations || []).map(
          (c: {
            id: string;
            type: string;
            name?: string | null;
            members: { user: { id: string; fullName: string; availability: string } }[];
            messages: { content: string }[];
          }) => {
            const other = c.members.find((m) => m.user.id !== user?.id)?.user;
            return {
              id: c.id,
              title: c.type === "GROUP" ? c.name || "Group Chat" : other?.fullName || "Direct Chat",
              subtitle: c.messages[0]?.content || `${c.members.length} members`,
              availability: c.type === "DIRECT" ? other?.availability : undefined,
            };
          }
        );
        setRooms(mapped);
        if (!activeRoomId && mapped.length > 0) setActiveRoomId(mapped[0].id);
      }
    } else {
      const res = await fetch("/api/chat/channels");
      if (res.ok) {
        const data = await res.json();
        const mapped: SidebarRoom[] = (data.channels || []).map(
          (ch: { id: string; name: string; description?: string | null; type: string }) => ({
            id: ch.id,
            title: `#${ch.name}`,
            subtitle: ch.description || ch.type,
          })
        );
        setRooms(mapped);
        if (!activeRoomId && mapped.length > 0) setActiveRoomId(mapped[0].id);
      }
    }
  }, [mode, user?.id, activeRoomId]);

  useEffect(() => {
    loadRooms();
  }, [loadRooms]);

  useEffect(() => {
    if (mode !== "chats") return;
    const socket = getSocket();
    const onNewConv = () => {
      loadRooms();
    };
    socket.on("conversation:new", onNewConv);
    return () => {
      socket.off("conversation:new", onNewConv);
    };
  }, [mode, loadRooms]);

  const loadMessages = useCallback(async () => {
    if (!activeRoomId) return;
    const param = mode === "chats" ? `conversationId=${activeRoomId}` : `channelId=${activeRoomId}`;
    const qParam = searchQ.trim() ? `&q=${encodeURIComponent(searchQ.trim())}` : "";
    const res = await fetch(`/api/chat/messages?${param}${qParam}`);
    if (res.ok) {
      const data = await res.json();
      setMessages(data.messages || []);
      setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: "smooth" }), 50);
    }
  }, [activeRoomId, mode, searchQ]);

  useEffect(() => {
    loadMessages();
  }, [loadMessages]);

  // Socket.IO real-time room subscription
  useEffect(() => {
    if (!activeRoomId) return;
    const socket = getSocket();
    const roomKey = mode === "chats" ? `conversation:${activeRoomId}` : `channel:${activeRoomId}`;
    socket.emit("room:join", roomKey);

    const onNew = (msg: ChatMessage & { conversationId?: string; channelId?: string }) => {
      const msgRoomId = mode === "chats" ? msg.conversationId : msg.channelId;
      if (msgRoomId && msgRoomId !== activeRoomId) {
        setUnreadCounts((prev) => ({ ...prev, [msgRoomId]: (prev[msgRoomId] || 0) + 1 }));
        return;
      }
      setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
      setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: "smooth" }), 50);
    };
    const onUpdated = (updated: Partial<ChatMessage> & { id: string }) => {
      setMessages((prev) => prev.map((m) => (m.id === updated.id ? { ...m, ...updated } : m)));
    };
    const onDeleted = ({ messageId }: { messageId: string }) => {
      setMessages((prev) => prev.filter((m) => m.id !== messageId));
    };
    const onReaction = ({
      messageId,
      reactions,
    }: {
      messageId: string;
      reactions: ChatMessage["reactions"];
    }) => {
      setMessages((prev) =>
        prev.map((m) => (m.id === messageId ? { ...m, reactions } : m))
      );
    };
    const onTyping = (data: {
      room: string;
      userId: string;
      fullName?: string;
      isTyping: boolean;
    }) => {
      if (data.room !== roomKey || data.userId === user?.id) return;
      setTypingUsers((prev) => {
        const next = { ...prev };
        if (data.isTyping && data.fullName) next[data.userId] = data.fullName;
        else delete next[data.userId];
        return next;
      });
    };

    socket.on("message:new", onNew);
    socket.on("message:updated", onUpdated);
    socket.on("message:deleted", onDeleted);
    socket.on("message:reaction", onReaction);
    socket.on("typing:update", onTyping);

    return () => {
      socket.emit("room:leave", roomKey);
      socket.off("message:new", onNew);
      socket.off("message:updated", onUpdated);
      socket.off("message:deleted", onDeleted);
      socket.off("message:reaction", onReaction);
      socket.off("typing:update", onTyping);
    };
  }, [activeRoomId, mode, user?.id]);

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim() || !activeRoomId) return;

    if (editingMsg) {
      const res = await fetch("/api/chat/messages", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messageId: editingMsg.id, content: text }),
      });
      if (res.ok) {
        setEditingMsg(null);
        setText("");
      }
      return;
    }

    const payload = {
      content: text,
      parentId: replyTo?.id || null,
      ...(mode === "chats" ? { conversationId: activeRoomId } : { channelId: activeRoomId }),
    };

    setText("");
    setReplyTo(null);
    const roomKey = mode === "chats" ? `conversation:${activeRoomId}` : `channel:${activeRoomId}`;
    getSocket().emit("typing:stop", { room: roomKey });

    await fetch("/api/chat/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !activeRoomId) return;
    const fd = new FormData();
    fd.append("file", file);
    const res = await fetch("/api/files", { method: "POST", body: fd });
    if (res.ok) {
      const { file: saved } = await res.json();
      await fetch("/api/chat/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          content: `Shared file: ${saved.name}`,
          type: "FILE",
          attachmentUrl: `/api/files/${saved.id}`,
          attachmentName: saved.name,
          ...(mode === "chats" ? { conversationId: activeRoomId } : { channelId: activeRoomId }),
        }),
      });
      toast({ title: "File shared" });
    }
  };

  const toggleReaction = async (messageId: string, emoji: string) => {
    await fetch("/api/chat/messages", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messageId, emoji }),
    });
  };

  const togglePin = async (msg: ChatMessage) => {
    await fetch("/api/chat/messages", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messageId: msg.id, isPinned: !msg.isPinned }),
    });
  };

  const deleteMsg = async (id: string) => {
    await fetch(`/api/chat/messages?id=${id}`, { method: "DELETE" });
  };

  const createRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === "chats") {
      const res = await fetch("/api/chat/conversations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: chatKind === "GROUP" || selectedMembers.length > 1 ? "GROUP" : "DIRECT",
          name: newName,
          memberIds: selectedMembers,
        }),
      });
      if (res.ok) {
        const { conversation } = await res.json();
        setCreateOpen(false);
        setSelectedMembers([]);
        setNewName("");
        setChatKind("DIRECT");
        await loadRooms();
        setActiveRoomId(conversation.id);
      } else {
        const err = await res.json();
        toast({ title: "Error", description: err.error, type: "error" });
      }
    } else {
      const res = await fetch("/api/chat/channels", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newName, type: newType }),
      });
      if (res.ok) {
        const { channel } = await res.json();
        setCreateOpen(false);
        setNewName("");
        await loadRooms();
        setActiveRoomId(channel.id);
      } else {
        const err = await res.json();
        toast({ title: "Error", description: err.error, type: "error" });
      }
    }
  };

  const convertMessageToTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskMsg) return;
    const res = await fetch("/api/tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: taskTitle,
        description: `Converted from message by ${taskMsg.sender.fullName}: "${taskMsg.content}"`,
        projectId: taskProjectId || null,
        priority: taskPriority,
        assigneeIds: taskAssigneeIds,
        dueDate: taskDueDate || null,
        sourceMessageId: taskMsg.id,
      }),
    });
    if (res.ok) {
      toast({
        title: "Task created from message",
        description: "The message and task are now linked.",
      });
      setTaskMsg(null);
      loadMessages();
    }
  };

  const activeRoom = rooms.find((r) => r.id === activeRoomId);
  const pinnedMessages = messages.filter((m) => m.isPinned);

  return (
    <div className="h-[calc(100vh-7rem)] flex rounded-2xl border border-[var(--of-border)] bg-[var(--of-surface)] overflow-hidden">
      {/* Left Room List */}
      <div className="w-72 border-r border-[var(--of-border)] flex flex-col shrink-0">
        <div className="p-3.5 border-b border-[var(--of-border)] flex items-center justify-between">
          <h2 className="text-sm font-semibold">
            {mode === "chats" ? "Direct & Group Chats" : "Channels"}
          </h2>
          <Button size="sm" variant="outline" onClick={() => setCreateOpen(true)}>
            <Plus className="h-3.5 w-3.5" />
          </Button>
        </div>

        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {rooms.map((r) => (
            <button
              key={r.id}
              onClick={() => {
                setActiveRoomId(r.id);
                setUnreadCounts((prev) => ({ ...prev, [r.id]: 0 }));
              }}
              className={cn(
                "w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left transition-colors",
                activeRoomId === r.id
                  ? "bg-[#6258E8]/10 text-[#6258E8]"
                  : "hover:bg-[var(--of-surface-muted)]"
              )}
            >
              {mode === "chats" ? (
                <Avatar name={r.title} availability={r.availability} size="sm" />
              ) : (
                <div className="h-7 w-7 rounded-lg bg-[#6258E8]/12 flex items-center justify-center text-[#6258E8]">
                  <Hash className="h-4 w-4" />
                </div>
              )}
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-xs font-semibold truncate">{r.title}</span>
                  {(unreadCounts[r.id] || 0) > 0 && (
                    <Badge variant="primary">{unreadCounts[r.id]}</Badge>
                  )}
                </div>
                <div className="text-[11px] text-[var(--of-text-secondary)] truncate">
                  {r.subtitle}
                </div>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Main Message Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Chat Header */}
        <div className="h-14 px-4 border-b border-[var(--of-border)] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-sm font-semibold truncate">
              {activeRoom?.title || "Select a conversation"}
            </div>
            <div className="text-[11px] text-[var(--of-text-secondary)] truncate">
              {activeRoom?.subtitle}
            </div>
          </div>

          <div className="relative w-52">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[var(--of-text-secondary)]" />
            <input
              value={searchQ}
              onChange={(e) => setSearchQ(e.target.value)}
              placeholder="Search messages..."
              className="w-full h-8 pl-8 pr-3 rounded-lg border border-[var(--of-border)] bg-[var(--of-bg)] text-xs"
            />
          </div>
        </div>

        {/* Pinned Banner */}
        {pinnedMessages.length > 0 && (
          <div className="px-4 py-2 bg-[#6258E8]/5 border-b border-[var(--of-border)] flex items-center gap-2 text-xs">
            <Pin className="h-3.5 w-3.5 text-[#6258E8] shrink-0" />
            <span className="font-medium truncate">
              Pinned: {pinnedMessages[pinnedMessages.length - 1].content}
            </span>
          </div>
        )}

        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {messages.map((m) => {
            const groupedReactions = m.reactions.reduce<Record<string, number>>(
              (acc, r) => {
                acc[r.emoji] = (acc[r.emoji] || 0) + 1;
                return acc;
              },
              {}
            );
            return (
              <div key={m.id} className="group flex items-start gap-3">
                <Avatar
                  name={m.sender.fullName}
                  availability={m.sender.availability}
                  size="sm"
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold">{m.sender.fullName}</span>
                    <span className="text-[10px] text-[var(--of-text-secondary)]">
                      {new Date(m.createdAt).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                    {m.isEdited && (
                      <span className="text-[10px] text-[var(--of-text-secondary)]">
                        (edited)
                      </span>
                    )}
                    {m.isPinned && <Badge variant="primary">Pinned</Badge>}
                  </div>

                  {m.parent && (
                    <div className="mt-1 pl-2.5 border-l-2 border-[#6258E8]/40 text-[11px] text-[var(--of-text-secondary)]">
                      Replying to {m.parent.sender.fullName}: {m.parent.content.slice(0, 60)}
                    </div>
                  )}

                  <p className="text-sm mt-0.5 whitespace-pre-wrap break-words">
                    {m.content}
                  </p>

                  {m.attachmentUrl && (
                    <a
                      href={m.attachmentUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 mt-1.5 rounded-lg border border-[var(--of-border)] px-2.5 py-1 text-xs text-[#6258E8] hover:bg-[var(--of-surface-muted)]"
                    >
                      <Paperclip className="h-3.5 w-3.5" />
                      {m.attachmentName || "Attachment"}
                    </a>
                  )}

                  {m.convertedTasks && m.convertedTasks.length > 0 && (
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {m.convertedTasks.map((t) => (
                        <Badge key={t.id} variant="success">
                          <CheckSquare className="h-3 w-3 mr-1" />
                          Task: {t.title} ({t.status})
                        </Badge>
                      ))}
                    </div>
                  )}

                  {/* Reactions */}
                  {Object.keys(groupedReactions).length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-1.5">
                      {Object.entries(groupedReactions).map(([emoji, count]) => (
                        <button
                          key={emoji}
                          onClick={() => toggleReaction(m.id, emoji)}
                          className="rounded-full border border-[var(--of-border)] bg-[var(--of-surface-muted)] px-2 py-0.5 text-xs hover:border-[#6258E8]"
                        >
                          {emoji} {count}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Message Hover Actions */}
                <div className="opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1 bg-[var(--of-surface)] border border-[var(--of-border)] rounded-lg p-0.5 shadow-sm">
                  <button
                    onClick={() => toggleReaction(m.id, EMOJIS[0])}
                    title="React 👍"
                    className="p-1 rounded hover:bg-[var(--of-surface-muted)]"
                  >
                    <Smile className="h-3.5 w-3.5" />
                  </button>
                  <button
                    onClick={() => setReplyTo(m)}
                    title="Reply"
                    className="p-1 rounded hover:bg-[var(--of-surface-muted)]"
                  >
                    <Reply className="h-3.5 w-3.5" />
                  </button>
                  <button
                    onClick={() => {
                      setTaskMsg(m);
                      setTaskTitle(m.content.slice(0, 80));
                    }}
                    title="Create Task from Message"
                    className="p-1 rounded text-[#6258E8] hover:bg-[#6258E8]/10"
                  >
                    <CheckSquare className="h-3.5 w-3.5" />
                  </button>
                  <button
                    onClick={() => togglePin(m)}
                    title="Pin message"
                    className="p-1 rounded hover:bg-[var(--of-surface-muted)]"
                  >
                    <Pin className="h-3.5 w-3.5" />
                  </button>
                  {m.sender.id === user?.id && (
                    <>
                      <button
                        onClick={() => {
                          setEditingMsg(m);
                          setText(m.content);
                        }}
                        title="Edit"
                        className="p-1 rounded hover:bg-[var(--of-surface-muted)]"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() => deleteMsg(m.id)}
                        title="Delete"
                        className="p-1 rounded text-[#E85D75] hover:bg-[#E85D75]/10"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
          <div ref={bottomRef} />
        </div>

        {/* Typing indicator */}
        {Object.values(typingUsers).length > 0 && (
          <div className="px-4 py-1 text-[11px] text-[var(--of-text-secondary)]">
            {Object.values(typingUsers).join(", ")} typing...
          </div>
        )}

        {/* Reply / Edit Banner */}
        {(replyTo || editingMsg) && (
          <div className="px-4 py-1.5 bg-[var(--of-surface-muted)] border-t border-[var(--of-border)] flex items-center justify-between text-xs">
            <span>
              {editingMsg
                ? `Editing message`
                : `Replying to ${replyTo?.sender.fullName}: ${replyTo?.content.slice(0, 50)}`}
            </span>
            <button
              onClick={() => {
                setReplyTo(null);
                setEditingMsg(null);
                setText("");
              }}
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Composer */}
        <form
          onSubmit={sendMessage}
          className="p-3 border-t border-[var(--of-border)] flex items-center gap-2"
        >
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileUpload}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="h-9 w-9 flex items-center justify-center rounded-xl border border-[var(--of-border)] hover:bg-[var(--of-surface-muted)]"
            title="Attach file"
          >
            <Paperclip className="h-4 w-4" />
          </button>
          <input
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              if (activeRoomId && user) {
                const roomKey =
                  mode === "chats" ? `conversation:${activeRoomId}` : `channel:${activeRoomId}`;
                getSocket().emit("typing:start", {
                  room: roomKey,
                  fullName: user.fullName,
                });
              }
            }}
            placeholder={
              activeRoom
                ? `Message ${activeRoom.title}...`
                : "Select a room to start messaging"
            }
            disabled={!activeRoomId}
            className="flex-1 h-9 px-3.5 rounded-xl border border-[var(--of-border)] bg-[var(--of-bg)] text-sm focus:outline-none"
          />
          <Button type="submit" disabled={!activeRoomId || !text.trim()}>
            <Send className="h-4 w-4" />
          </Button>
        </form>
      </div>

      {/* Create Room Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title={mode === "chats" ? "Start Conversation" : "Create Channel"}
      >
        <form onSubmit={createRoom} className="space-y-3.5">
          {mode === "channels" ? (
            <>
              <div>
                <label className="block text-xs font-medium mb-1">Channel Name</label>
                <input
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g. product-launch"
                  className="w-full h-9 px-3 rounded-xl border border-[var(--of-border)] bg-[var(--of-bg)] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Type</label>
                <select
                  value={newType}
                  onChange={(e) => setNewType(e.target.value)}
                  className="w-full h-9 px-3 rounded-xl border border-[var(--of-border)] bg-[var(--of-bg)] text-sm"
                >
                  <option value="PUBLIC">Public</option>
                  <option value="PRIVATE">Private</option>
                  <option value="DEPARTMENT">Department</option>
                  <option value="PROJECT">Project</option>
                </select>
              </div>
            </>
          ) : (
            <>
              <div>
                <label className="block text-xs font-medium mb-1">Conversation Type</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setChatKind("DIRECT")}
                    className={cn(
                      "h-8 rounded-xl border text-xs font-medium",
                      chatKind === "DIRECT"
                        ? "border-[#6258E8] bg-[#6258E8]/10 text-[#6258E8]"
                        : "border-[var(--of-border)]"
                    )}
                  >
                    1-on-1 Direct
                  </button>
                  <button
                    type="button"
                    onClick={() => setChatKind("GROUP")}
                    className={cn(
                      "h-8 rounded-xl border text-xs font-medium",
                      chatKind === "GROUP"
                        ? "border-[#6258E8] bg-[#6258E8]/10 text-[#6258E8]"
                        : "border-[var(--of-border)]"
                    )}
                  >
                    Group Chat
                  </button>
                </div>
              </div>
              {(chatKind === "GROUP" || selectedMembers.length > 1) && (
                <div>
                  <label className="block text-xs font-medium mb-1">Group Name</label>
                  <input
                    required={chatKind === "GROUP"}
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="e.g. Engineering Squad"
                    className="w-full h-9 px-3 rounded-xl border border-[var(--of-border)] bg-[var(--of-bg)] text-sm"
                  />
                </div>
              )}
              <div>
                <label className="block text-xs font-medium mb-1">Select Members</label>
                <div className="max-h-48 overflow-y-auto rounded-xl border border-[var(--of-border)] p-2 space-y-1.5">
                  {users
                    .filter((u) => u.id !== user?.id)
                    .map((u) => (
                      <label key={u.id} className="flex items-center gap-2 text-xs cursor-pointer">
                        <input
                          type="checkbox"
                          checked={selectedMembers.includes(u.id)}
                          onChange={(e) =>
                            setSelectedMembers((prev) =>
                              e.target.checked
                                ? [...prev, u.id]
                                : prev.filter((id) => id !== u.id)
                            )
                          }
                        />
                        <span>{u.fullName}</span>
                        <span className="text-[var(--of-text-secondary)]">
                          ({u.designation})
                        </span>
                      </label>
                    ))}
                </div>
              </div>
            </>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Create</Button>
          </div>
        </form>
      </Modal>

      {/* Convert Message to Task Modal */}
      <Modal
        open={!!taskMsg}
        onClose={() => setTaskMsg(null)}
        title="Convert Message to Linked Task"
        description="The generated task will remain linked to the original message."
      >
        <form onSubmit={convertMessageToTask} className="space-y-3.5">
          <div>
            <label className="block text-xs font-medium mb-1">Task Title</label>
            <input
              required
              value={taskTitle}
              onChange={(e) => setTaskTitle(e.target.value)}
              className="w-full h-9 px-3 rounded-xl border border-[var(--of-border)] bg-[var(--of-bg)] text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Project</label>
              <select
                value={taskProjectId}
                onChange={(e) => setTaskProjectId(e.target.value)}
                className="w-full h-9 px-3 rounded-xl border border-[var(--of-border)] bg-[var(--of-bg)] text-sm"
              >
                <option value="">General</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Priority</label>
              <select
                value={taskPriority}
                onChange={(e) => setTaskPriority(e.target.value)}
                className="w-full h-9 px-3 rounded-xl border border-[var(--of-border)] bg-[var(--of-bg)] text-sm"
              >
                <option value="LOW">Low</option>
                <option value="MEDIUM">Medium</option>
                <option value="HIGH">High</option>
                <option value="URGENT">Urgent</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Due Date</label>
            <input
              type="date"
              value={taskDueDate}
              onChange={(e) => setTaskDueDate(e.target.value)}
              className="w-full h-9 px-3 rounded-xl border border-[var(--of-border)] bg-[var(--of-bg)] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Assignees</label>
            <div className="max-h-28 overflow-y-auto rounded-xl border border-[var(--of-border)] p-2 space-y-1">
              {users.map((u) => (
                <label key={u.id} className="flex items-center gap-2 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={taskAssigneeIds.includes(u.id)}
                    onChange={(e) =>
                      setTaskAssigneeIds((prev) =>
                        e.target.checked ? [...prev, u.id] : prev.filter((id) => id !== u.id)
                      )
                    }
                  />
                  <span>{u.fullName}</span>
                </label>
              ))}
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setTaskMsg(null)}>
              Cancel
            </Button>
            <Button type="submit">Create Linked Task</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

