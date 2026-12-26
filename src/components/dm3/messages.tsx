"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronLeft, MessageSquare, Search, Send, Trash2, UserSearch, Users } from "lucide-react";
import { api } from "@/lib/store";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import {
  PAvatar, PButton, PCard, PChip, PEmpty, PGem, PScreen, PSkeleton, PSearch, PTabs, fmtWhen,
} from "./kit";

/* ============================================================
   MESSAGES — the Director's communication desk on the real
   conversation engine: threads, contacts, history, send,
   delete. Two panes on desktop, drill-down on mobile.
   ============================================================ */

type Conversation = {
  id: string;
  type: "DIRECT" | "CLASS_GROUP" | "SUBJECT_GROUP";
  title: string | null;
  sectionId: string | null;
  other: { userId: string; displayName: string; avatarColor: string | null; role: string } | null;
  participantCount: number;
  unread: boolean;
  lastMessage: { body: string; senderName: string; sentAt: string } | null;
};
type Contact = {
  userId: string; displayName: string; role: string; avatarColor: string | null; sectionLabel: string; isTeacher: boolean;
};
type ThreadData = {
  conversation: {
    id: string; type: string; title: string | null;
    participants: { userId: string; displayName: string; avatarColor: string | null; role: string }[];
  };
  messages: { id: string; senderId: string; body: string; sentAt: string; readAt: string | null }[];
  me: string;
};

export function Dm3Messages() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [tab, setTab] = React.useState("chats");
  const [q, setQ] = React.useState("");
  const [roleFilter, setRoleFilter] = React.useState("ALL");
  const [picked, setPicked] = React.useState<string | null>(null);
  const [draft, setDraft] = React.useState("");

  const { data: convs, isLoading: convsLoading } = useQuery<{ conversations: Conversation[] }>({
    queryKey: ["dm-chat"],
    queryFn: () => api("/api/chat"),
    staleTime: 8_000,
  });
  const { data: contacts } = useQuery<{ contacts: Contact[]; total: number }>({
    queryKey: ["dm-chat-contacts"],
    queryFn: () => api("/api/chat/contacts"),
    staleTime: 20_000,
    enabled: tab === "contacts",
  });
  const { data: thread, isLoading: threadLoading } = useQuery<ThreadData>({
    queryKey: ["dm-chat-thread", picked],
    queryFn: () => api<ThreadData>(`/api/chat/conversations/${picked}/messages`),
    enabled: !!picked,
    staleTime: 3_000,
  });

  const send = useMutation({
    mutationFn: (body: string) =>
      api(`/api/chat/conversations/${picked}/messages`, { method: "POST", body: JSON.stringify({ body }) }),
    onSuccess: () => {
      setDraft("");
      qc.invalidateQueries({ queryKey: ["dm-chat-thread", picked] });
      qc.invalidateQueries({ queryKey: ["dm-chat"] });
    },
    onError: (e: Error) => toast({ title: "Could not send", description: e.message, variant: "destructive" }),
  });

  const remove = useMutation({
    mutationFn: (messageId: string) => api(`/api/chat/messages/${messageId}`, { method: "DELETE" }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["dm-chat-thread", picked] });
      toast({ title: "Message deleted" });
    },
  });

  const startWith = useMutation({
    mutationFn: async (userId: string) => {
      const res = await api<{ id: string }>("/api/chat/conversations", { method: "POST", body: JSON.stringify({ withUserId: userId }) });
      return res.id;
    },
    onSuccess: (convId) => {
      qc.invalidateQueries({ queryKey: ["dm-chat"] });
      setTab("chats");
      setPicked(convId);
    },
    onError: (e: Error) => toast({ title: "Could not open", description: e.message, variant: "destructive" }),
  });

  const filteredConvs = (convs?.conversations ?? []).filter((c) => {
    if (!q.trim()) return true;
    const needle = q.toLowerCase();
    return (c.title ?? c.other?.displayName ?? "").toLowerCase().includes(needle);
  });
  const filteredContacts = (contacts?.contacts ?? []).filter((c) => {
    if (roleFilter !== "ALL" && c.role !== roleFilter) return false;
    if (!q.trim()) return true;
    const needle = q.toLowerCase();
    return c.displayName.toLowerCase().includes(needle) || c.sectionLabel.toLowerCase().includes(needle);
  });
  const teacherCount = (contacts?.contacts ?? []).filter((c) => c.isTeacher).length;

  const activeConv = convs?.conversations.find((c) => c.id === picked);
  const threadEndRef = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => { threadEndRef.current?.scrollIntoView({ behavior: "smooth" }); }, [thread?.messages.length, picked]);

  /* ---------- the thread (right pane / mobile drill) ---------- */
  const threadPane = picked ? (
    <PCard className="!p-0 overflow-hidden flex flex-col" style={{ height: "min(72dvh, 640px)" }}>
      <div className="flex items-center gap-2.5 px-4 py-3" style={{ borderBottom: "1px solid var(--hair)" }}>
        <button className="pbtn pbtn--ghost pbtn--ico !min-h-[32px] !w-[32px] lg:hidden" onClick={() => setPicked(null)} aria-label="Back to conversations">
          <ChevronLeft className="h-4 w-4" strokeWidth={2.5} />
        </button>
        {activeConv?.other ? (
          <PAvatar name={activeConv.other.displayName} color={activeConv.other.avatarColor} size="sm" />
        ) : (
          <span className="pgem pgem--sm"><Users className="h-[13px] w-[13px]" strokeWidth={2.2} /></span>
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13.5px] font-bold">{activeConv?.title ?? activeConv?.other?.displayName ?? "Conversation"}</p>
          <p className="pv-num text-[10px]" style={{ color: "var(--ink-3)" }}>
            {activeConv?.type === "DIRECT" ? "direct message" : `${activeConv?.participantCount ?? 0} participants`}
          </p>
        </div>
      </div>

      <div className="pv-scroll flex-1 overflow-y-auto px-3 py-3 space-y-2">
        {threadLoading && Array.from({ length: 5 }).map((_, i) => <PSkeleton key={i} h={40} className="!rounded-2xl" />)}
        {(thread?.messages ?? []).map((m) => {
          const mine = m.senderId === thread?.me;
          const sender = thread?.conversation.participants.find((p) => p.userId === m.senderId);
          return (
            <div key={m.id} className={cn("flex flex-col gap-0.5", mine ? "items-end" : "items-start")}>
              <div
                className={cn("group max-w-[78%] rounded-[18px] px-3.5 py-2 text-[12.5px] font-semibold leading-relaxed")}
                style={
                  mine
                    ? { background: "linear-gradient(165deg, color-mix(in srgb, var(--z) 90%, white), var(--z))", color: "#fff", borderBottomRightRadius: 6, boxShadow: "0 8px 18px -10px color-mix(in srgb, var(--z) 70%, transparent)" }
                    : { background: "color-mix(in srgb, var(--ink) 6%, transparent)", color: "var(--ink)", borderBottomLeftRadius: 6, boxShadow: "inset 0 0 0 1px var(--hair)" }
                }
              >
                {!mine && sender && <span className="mb-0.5 block text-[10px] font-extrabold" style={{ color: "var(--z)" }}>{sender.displayName}</span>}
                {m.body}
              </div>
              <div className="flex items-center gap-1.5">
                <span className="pv-num text-[9px]" style={{ color: "var(--ink-3)" }}>{fmtWhen(m.sentAt)}</span>
                {mine && (
                  <button
                    className="opacity-0 group-hover:opacity-100 transition-opacity"
                    style={{ color: "#dc2626" }}
                    onClick={() => remove.mutate(m.id)}
                    aria-label="Delete message"
                    type="button"
                  >
                    <Trash2 className="h-3 w-3" strokeWidth={2.2} />
                  </button>
                )}
              </div>
            </div>
          );
        })}
        {thread && thread.messages.length === 0 && !threadLoading && (
          <PEmpty icon={MessageSquare} title="No messages yet" hint="Say the first word." />
        )}
        <div ref={threadEndRef} />
      </div>

      <form
        className="flex items-center gap-2 p-3"
        style={{ borderTop: "1px solid var(--hair)" }}
        onSubmit={(e) => { e.preventDefault(); const body = draft.trim(); if (body) send.mutate(body); }}
      >
        <input
          className="pf flex-1"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Write a message…"
          aria-label="Message"
        />
        <PButton type="submit" icon={Send} busy={send.isPending} ariaLabel="Send" />
      </form>
    </PCard>
  ) : null;

  /* ---------- the list (left pane) ---------- */
  const listPane = (
    <>
      <section className="flex flex-wrap items-center gap-2 pv-rise-2">
        <PSearch value={q} onChange={setQ} placeholder={tab === "chats" ? "Search conversations…" : "Search people…"} className="flex-1 min-w-[160px]" />
      </section>
      <PTabs
        className="pv-rise-2"
        value={tab}
        onChange={setTab}
        tabs={[
          { key: "chats", label: "Conversations", icon: MessageSquare, badge: convs?.conversations.length || undefined },
          { key: "contacts", label: "Contacts", icon: UserSearch },
        ]}
      />
      {tab === "contacts" && (
        <div className="flex flex-wrap items-center gap-1.5 pb-2">
          {[
            { key: "ALL", label: `Everyone ${contacts?.total ?? 0}` },
            { key: "TEACHER", label: `Teachers ${teacherCount}` },
            { key: "STUDENT", label: "Students" },
          ].map((f) => (
            <button
              key={f.key}
              className="pychip"
              data-on={roleFilter === f.key}
              onClick={() => setRoleFilter(f.key)}
              type="button"
            >
              {f.label}
            </button>
          ))}
        </div>
      )}
      {tab === "chats" ? (
        <PCard className="p-2 sm:p-3 pv-rise-3">
          {convsLoading ? (
            <div className="space-y-2 p-1">{Array.from({ length: 5 }).map((_, i) => <PSkeleton key={i} h={54} className="!rounded-2xl" />)}</div>
          ) : filteredConvs.length === 0 ? (
            <PEmpty icon={MessageSquare} title="No conversations" hint="Open a contact below to start one." action={<PButton size="sm" variant="ghost" onClick={() => setTab("contacts")}>Find people</PButton>} />
          ) : (
            <div className="pv-scroll max-h-[62vh] overflow-y-auto pr-1 space-y-0.5">
              {filteredConvs.map((c) => (
                <button key={c.id} className={cn("prow", picked === c.id && "prow-drag")} onClick={() => setPicked(c.id)} type="button">
                  {c.other ? (
                    <PAvatar name={c.other.displayName} color={c.other.avatarColor} size="sm" />
                  ) : (
                    <span className="pgem pgem--sm"><Users className="h-[13px] w-[13px]" strokeWidth={2.2} /></span>
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[12.5px] font-bold">{c.title ?? c.other?.displayName ?? "Group"}</span>
                    <span className="pv-num block truncate text-[10px]" style={{ color: "var(--ink-3)" }}>
                      {c.lastMessage ? `${c.lastMessage.senderName.split(" ")[0]}: ${c.lastMessage.body}` : "no messages yet"}
                    </span>
                  </span>
                  {c.unread && <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: "var(--z)" }} aria-label="unread" />}
                  <span className="pv-num shrink-0 text-[9px]" style={{ color: "var(--ink-3)" }}>{c.lastMessage ? fmtWhen(c.lastMessage.sentAt) : ""}</span>
                </button>
              ))}
            </div>
          )}
        </PCard>
      ) : (
        <PCard className="p-2 sm:p-3 pv-rise-3">
          <p className="pf-label px-2 pt-1 pb-1.5">{filteredContacts.length} of {contacts?.total ?? 0} people</p>
          <div className="pv-scroll max-h-[62vh] overflow-y-auto pr-1 space-y-0.5">
            {filteredContacts.map((c) => (
              <button key={c.userId} className="prow" onClick={() => startWith.mutate(c.userId)} type="button">
                <PAvatar name={c.displayName} color={c.avatarColor} size="sm" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[12.5px] font-bold">{c.displayName}</span>
                  <span className="pv-num block truncate text-[10px]" style={{ color: "var(--ink-3)" }}>{c.sectionLabel}</span>
                </span>
                <PChip tone="mute">{c.role.replace("_", " ").toLowerCase()}</PChip>
              </button>
            ))}
          </div>
        </PCard>
      )}
    </>
  );

  return (
    <PScreen
      zone="lime"
      overline="Director · Communications"
      title={activeConv ? (activeConv.title ?? activeConv.other?.displayName ?? "Conversation") : "Messages"}
      icon={MessageSquare}
      onBack={picked && activeConv ? () => setPicked(null) : undefined}
      backLabel="Conversations"
      pills={
        <>
          <PChip dot>{convs?.conversations.length ?? "…"} conversations</PChip>
          {(convs?.conversations.filter((c) => c.unread).length ?? 0) > 0 && (
            <PChip tone="warn">{convs!.conversations.filter((c) => c.unread).length} unread</PChip>
          )}
        </>
      }
    >
      <div className="grid gap-3 lg:grid-cols-[minmax(300px,400px)_1fr]">
        {/* the list — full width on mobile until a thread is picked */}
        <div className={picked ? "hidden lg:block" : undefined}>{listPane}</div>
        {picked ? (
          threadPane
        ) : (
          <div className="hidden lg:block">
            <PCard style={{ height: "min(72dvh, 640px)" }}>
              <PEmpty icon={MessageSquare} title="Pick a conversation" hint="Or open a contact to start a new one." />
            </PCard>
          </div>
        )}
      </div>
    </PScreen>
  );
}
