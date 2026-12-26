"use client";

import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronLeft, MessageSquarePlus, Search, Send } from "lucide-react";
import { api } from "@/lib/store";
import type { SessionUser } from "@/lib/auth";
import { cn } from "@/lib/utils";
import { PortalSheet, d8Toast, initialsOf, timeAgo, useAutoScroll } from "./kit";
import { useD8 } from "./ui";

/* ============================================================
   D8 CHAT — the same carbon/alabaster hardware as the rest of
   Director's Mode. Real conversations on the school's message
   backend: DIRECT threads, pinned composer, live unread badges.
   ============================================================ */

type Conv = {
  id: string;
  type: string;
  title: string | null;
  other: { id: string; displayName: string; avatarColor: string | null; role: string } | null;
  subject: { name: string } | null;
  participantCount: number;
  unreadCount: number;
  lastMessage: { body: string; senderId: string; sentAt: string; hasAttachment: boolean } | null;
  unread: boolean;
};
type Contact = { userId: string; displayName: string; role: string; avatarColor: string | null; sectionLabel: string; isTeacher: boolean };
type Msg = { id: string; senderId: string; body: string; sentAt: string; attachment: { id: string; name: string } | null };

export function D8Chat() {
  const d8 = useD8();
  if (d8.chatConv) return <Thread convId={d8.chatConv} />;
  return <ConversationList />;
}

/* ---------------- the conversation list ---------------- */
function ConversationList() {
  const d8 = useD8();
  const [newOpen, setNewOpen] = useState(false);
  const [term, setTerm] = useState("");
  const q = useQuery<{ conversations: Conv[] }>({
    queryKey: ["dm8-chats"],
    queryFn: () => api<{ conversations: Conv[] }>("/api/chat"),
    staleTime: 8_000,
    retry: 1,
  });

  const rows = useMemo(() => {
    const needle = term.trim().toLowerCase();
    return (q.data?.conversations ?? []).filter((c) => !needle || (c.other?.displayName ?? c.title ?? "").toLowerCase().includes(needle));
  }, [q.data, term]);

  return (
    <div className="flex h-full flex-col">
      <div className="flex-1 min-h-0 overflow-y-auto d8-scroll px-3 pb-4">
        <div className="sticky top-0 z-10 -mx-3 mb-2 px-3 pb-2 pt-3" style={{ background: "color-mix(in srgb, var(--d8-canvas) 92%, transparent)", backdropFilter: "blur(8px)" }}>
          <div className="relative">
            <Search size={14} strokeWidth={2.4} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2" style={{ color: "var(--d8-ink-3)" }} />
            <input className="d8-field" style={{ paddingLeft: 38, minHeight: 42 }} placeholder="Search conversations…" value={term} onChange={(e) => setTerm(e.target.value)} aria-label="Search conversations" />
          </div>
        </div>

        {q.isLoading ? (
          <div className="flex flex-col gap-2">{[0, 1, 2, 3].map((i) => <div key={i} className="d8-card h-[64px]" />)}</div>
        ) : rows.length === 0 ? (
          <div className="d8-zero mt-6">
            <MessageSquarePlus size={22} strokeWidth={2} />
            <p className="text-[13px] font-bold" style={{ color: "var(--d8-ink-2)" }}>No conversations yet</p>
            <p className="text-[11.5px]">Start one with any teacher, student or the front office.</p>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {rows.map((c) => (
              <button key={c.id} type="button" className="d8-row" onClick={() => d8.setChatConv(c.id)}>
                <span className="grid size-10 shrink-0 place-items-center rounded-xl text-[12px] font-extrabold" style={{ background: "var(--d8-well)", border: "1px solid var(--d8-hairline)", color: "var(--d8-amber)" }}>
                  {initialsOf(c.other?.displayName ?? c.title ?? "?")}
                </span>
                <span className="flex min-w-0 flex-1 flex-col items-start gap-0.5">
                  <span className="d8-name truncate">{c.other?.displayName ?? c.title ?? "Conversation"}</span>
                  <span className="d8-micro truncate">
                    {c.subject ? `${c.subject.name} · ` : ""}{c.lastMessage?.body?.slice(0, 46) ?? "No messages yet"}
                  </span>
                </span>
                <span className="flex flex-none flex-col items-end gap-1">
                  <span className="d8-eyebrow" style={{ fontSize: 8 }}>{c.lastMessage ? timeAgo(c.lastMessage.sentAt) : ""}</span>
                  {c.unreadCount > 0 && (
                    <span className="grid h-[16px] min-w-[16px] place-items-center rounded-full px-1 text-[9px] font-extrabold text-white" style={{ background: "var(--d8-accent)" }}>
                      {c.unreadCount > 9 ? "9+" : c.unreadCount}
                    </span>
                  )}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* new conversation — parked in-flow above the dock, never floating over rows */}
      <div className="flex-none px-3 pb-3" style={{ marginBottom: "calc(78px + env(safe-area-inset-bottom))" }}>
        <button type="button" className="d8-cta d8-footer-act m-0" onClick={() => setNewOpen(true)}>
          <MessageSquarePlus size={15} strokeWidth={2.4} /> New Conversation
        </button>
      </div>

      <NewConversationSheet open={newOpen} onClose={() => setNewOpen(false)} />
    </div>
  );
}

/* ---------------- start a conversation (contacts directory) ---------------- */
function NewConversationSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const d8 = useD8();
  const [term, setTerm] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const q = useQuery<{ contacts: Contact[] }>({
    queryKey: ["dm8-contacts"],
    queryFn: () => api<{ contacts: Contact[] }>("/api/chat/contacts"),
    enabled: open,
    staleTime: 60_000,
    retry: 1,
  });

  const rows = useMemo(() => {
    const needle = term.trim().toLowerCase();
    return (q.data?.contacts ?? []).filter((c) => !needle || c.displayName.toLowerCase().includes(needle) || c.sectionLabel.toLowerCase().includes(needle));
  }, [q.data, term]);

  const start = async (userId: string) => {
    setBusyId(userId);
    try {
      const res = await api<{ id: string }>("/api/chat/conversations", { method: "POST", body: JSON.stringify({ withUserId: userId }) });
      d8.setChatConv(res.id);
      onClose();
    } catch (e) {
      d8Toast("Could not start", e instanceof Error ? e.message : "Try again", "risk");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <PortalSheet
      open={open}
      onClose={onClose}
      eyebrow="People directory"
      title="New conversation"
      sub={`${q.data?.contacts.length ?? 0} people reachable`}
      dock
      leading={<span className="d8-cab" data-tone="copper"><MessageSquarePlus size={17} strokeWidth={2.3} /></span>}
    >
      <input className="d8-field" style={{ minHeight: 42 }} placeholder="Search people…" value={term} onChange={(e) => setTerm(e.target.value)} aria-label="Search people" />
      <div className="flex flex-col gap-1.5">
        {rows.slice(0, 60).map((c) => (
          <button key={c.userId} type="button" className="d8-row" onClick={() => start(c.userId)} disabled={busyId === c.userId}>
            <span className="grid size-9 shrink-0 place-items-center rounded-[10px] text-[11px] font-extrabold" style={{ background: "var(--d8-well)", border: "1px solid var(--d8-hairline)", color: "var(--d8-amber)" }}>
              {initialsOf(c.displayName)}
            </span>
            <span className="flex min-w-0 flex-1 flex-col items-start">
              <span className="d8-name truncate" style={{ fontSize: 14.5 }}>{c.displayName}</span>
              <span className="d8-micro truncate">{c.sectionLabel}</span>
            </span>
          </button>
        ))}
        {rows.length === 0 && <p className="d8-micro py-4 text-center">No matches.</p>}
      </div>
    </PortalSheet>
  );
}

/* ---------------- one thread with its pinned composer ---------------- */
function Thread({ convId }: { convId: string }) {
  const d8 = useD8();
  const qc = useQueryClient();
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const q = useQuery<{ conversation: { participants: { userId: string; displayName: string; role: string }[] }; messages: Msg[]; me: string }>({
    queryKey: ["dm8-conv", convId],
    queryFn: () => api(`/api/chat/conversations/${convId}/messages`),
    staleTime: 5_000,
    retry: 1,
  });
  const scrollRef = useAutoScroll<HTMLDivElement>(q.data?.messages.length ?? 0);

  const other = q.data?.conversation.participants.find((p) => p.userId !== q.data?.me);

  const send = async () => {
    const body = text.trim();
    if (!body || sending) return;
    setSending(true);
    try {
      await api(`/api/chat/conversations/${convId}/messages`, { method: "POST", body: JSON.stringify({ body }) });
      setText("");
      await qc.invalidateQueries({ queryKey: ["dm8-conv", convId] });
      await qc.invalidateQueries({ queryKey: ["dm8-chats"] });
    } catch (e) {
      d8Toast("Not sent", e instanceof Error ? e.message : "Try again", "risk");
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="flex h-full flex-col">
      {/* thread head */}
      <div className="flex flex-none items-center gap-2.5 border-b px-3 py-2" style={{ borderColor: "var(--d8-hairline)" }}>
        <button type="button" className="d8-pod" onClick={() => d8.setChatConv(null)} aria-label="Back to conversations">
          <ChevronLeft size={16} strokeWidth={2.6} />
        </button>
        <span className="grid size-9 place-items-center rounded-[10px] text-[11px] font-extrabold" style={{ background: "var(--d8-well)", border: "1px solid var(--d8-hairline)", color: "var(--d8-amber)" }}>
          {initialsOf(other?.displayName ?? "?")}
        </span>
        <span className="min-w-0 flex-1">
          <span className="d8-name block truncate" style={{ fontSize: 14.5 }}>{other?.displayName ?? "Conversation"}</span>
          <span className="d8-eyebrow block truncate">{other?.role === "STUDENT" ? "Student" : other?.role === "TEACHER" || other?.role === "CLASS_TEACHER" ? "Teacher" : "Staff"}</span>
        </span>
      </div>

      {/* the message river — this screen's single scroll owner */}
      <div ref={scrollRef} className="d8-scroll min-h-0 flex-1 overflow-y-auto px-3 py-3" role="log" aria-label="Messages">
        <div className="flex flex-col gap-2">
          {(q.data?.messages ?? []).map((m) => {
            const mine = m.senderId === q.data?.me;
            return (
              <span key={m.id} className={cn("d8-bubble", mine ? "self-end" : "self-start")} data-me={mine}>
                {m.body}
                <span className="mt-1 block text-right text-[9px] font-bold opacity-70">{timeAgo(m.sentAt)}</span>
              </span>
            );
          })}
          {q.isLoading && <p className="d8-micro py-4 text-center">Opening conversation…</p>}
        </div>
      </div>

      {/* pinned composer — inside the flow, above the dock */}
      <div
        className="flex flex-none items-end gap-2 border-t px-3 py-2.5"
        style={{ borderColor: "var(--d8-hairline)", background: "var(--d8-depth)", marginBottom: "calc(78px + env(safe-area-inset-bottom))" }}
      >
        <textarea
          className="d8-field flex-1 resize-none"
          rows={1}
          placeholder="Write a message…"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              send();
            }
          }}
          aria-label="Message"
          style={{ minHeight: 44, maxHeight: 108 }}
        />
        <button type="button" className="d8-cta" style={{ minWidth: 48, padding: 0 }} onClick={send} disabled={sending || !text.trim()} aria-label="Send message">
          <Send size={16} strokeWidth={2.4} />
        </button>
      </div>
    </div>
  );
}
