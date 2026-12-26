"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronLeft, MessageSquare, Search, Send, Trash2, UserSearch, Users, X } from "lucide-react";
import { api } from "@/lib/store";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import {
  DmAvatar, DmButton, DmCard, DmEmpty, DmPill, DmScreen, DmSearch, DmSectionHead, DmSkeleton, DmTabs, fmtWhen,
} from "./dm-kit";

/* ============================================================
   DM MESSAGES — the director's communication center, on the
   same conversation engine the school already runs (no fake
   features): conversations, contacts (all staff + students),
   message history, send, delete. Two-pane on desktop, drill
   on mobile.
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
  messages: {
    id: string; senderId: string; body: string; sentAt: string; readAt: string | null;
  }[];
  me: string;
};

export function DmMessages() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [tab, setTab] = React.useState<string>("chats");
  const [q, setQ] = React.useState("");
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
  const filteredContacts = (contacts?.contacts ?? []).filter((c) =>
    !q.trim() || c.displayName.toLowerCase().includes(q.toLowerCase()) || c.sectionLabel.toLowerCase().includes(q.toLowerCase()),
  );

  const activeConv = convs?.conversations.find((c) => c.id === picked);
  const threadEndRef = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => { threadEndRef.current?.scrollIntoView({ behavior: "smooth" }); }, [thread?.messages.length, picked]);

  return (
    <DmScreen
      zone="sprout"
      overline="Communications · Messages"
      title={activeConv ? (activeConv.title ?? activeConv.other?.displayName ?? "Conversation") : "Messages"}
      icon={MessageSquare}
      onBack={picked ? () => setPicked(null) : undefined}
      backLabel="Back to conversations"
      pills={convs ? <DmPill tone="mute">{convs.conversations.length} conversations</DmPill> : undefined}
    >
      <div className={cn("grid gap-3 dmv-rise-2", picked ? "lg:grid-cols-[300px_1fr]" : "")}>
        {/* ---------- rail: chats / contacts ---------- */}
        <div className={cn("space-y-2.5", picked && "hidden lg:block")}>
          <DmTabs
            tabs={[
              { key: "chats", label: "Chats", icon: MessageSquare },
              { key: "contacts", label: "Directory", icon: UserSearch },
            ]}
            value={tab}
            onChange={setTab}
          />
          <DmSearch value={q} onChange={setQ} placeholder={tab === "chats" ? "Search conversations…" : "Search people…"} id="dm-msg-search" />

          {tab === "chats" && (
            <DmCard flat className="!p-2">
              {convsLoading && <div className="space-y-1.5 p-1">{Array.from({ length: 5 }).map((_, i) => <DmSkeleton key={i} h={52} />)}</div>}
              {!convsLoading && filteredConvs.length === 0 && (
                <DmEmpty icon={Users} title="No conversations yet" hint="Open the directory and message a teacher." />
              )}
              <ul className="dmv-scroll max-h-[64vh]">
                {filteredConvs.map((c) => (
                  <li key={c.id}>
                    <button
                      className={cn("dmr w-full", picked === c.id && "bg-[color:var(--z-soft)] border-[color:var(--z)]")}
                      onClick={() => setPicked(c.id)}
                      type="button"
                    >
                      {c.other ? (
                        <DmAvatar name={c.other.displayName} color={c.other.avatarColor} size="sm" />
                      ) : (
                        <span className="dmg-em dmg-em--sm"><Users className="h-[14px] w-[14px]" strokeWidth={2.2} /></span>
                      )}
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[12.5px] font-bold text-[color:var(--dmc-ink)]">
                          {c.title ?? c.other?.displayName ?? "Group"}
                        </span>
                        <span className="block truncate text-[10px] font-medium text-[color:var(--dmc-ink3)]">
                          {c.lastMessage ? `${c.lastMessage.senderName.split(" ")[0]}: ${c.lastMessage.body.slice(0, 34)}` : "no messages yet"}
                        </span>
                      </span>
                      {c.lastMessage && <span className="dmv-num shrink-0 text-[9px] text-[color:var(--dmc-ink3)]">{fmtWhen(c.lastMessage.sentAt)}</span>}
                      {c.unread && <span className="dmv-live shrink-0 !h-2 !w-2" aria-label="unread" />}
                    </button>
                  </li>
                ))}
              </ul>
            </DmCard>
          )}

          {tab === "contacts" && (
            <DmCard flat className="!p-2">
              <ul className="dmv-scroll max-h-[64vh]">
                {filteredContacts.slice(0, 80).map((c) => (
                  <li key={c.userId}>
                    <button className="dmr w-full" onClick={() => startWith.mutate(c.userId)} type="button">
                      <DmAvatar name={c.displayName} color={c.avatarColor} size="sm" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[12.5px] font-bold text-[color:var(--dmc-ink)]">{c.displayName}</span>
                        <span className="block truncate text-[10px] font-medium text-[color:var(--dmc-ink3)]">
                          {c.role.replace("_", " ").toLowerCase()} · {c.sectionLabel}
                        </span>
                      </span>
                      <MessageSquare className="h-3.5 w-3.5 shrink-0 text-[color:var(--z)]" strokeWidth={2.2} />
                    </button>
                  </li>
                ))}
                {filteredContacts.length === 0 && <p className="py-5 text-center text-[11.5px] font-semibold text-[color:var(--dmc-ink3)]">No match.</p>}
              </ul>
            </DmCard>
          )}
        </div>

        {/* ---------- thread ---------- */}
        {picked ? (
          <div className="flex flex-col gap-2.5">
            <DmCard flat className="!p-2.5 dmv-rise">
              <div className="flex items-center gap-2.5">
                <button className="dmb dmb--ghost dmb--ico lg:hidden" onClick={() => setPicked(null)} aria-label="Back" type="button">
                  <ChevronLeft className="h-4 w-4" strokeWidth={2.4} />
                </button>
                {thread?.conversation ? (
                  <>
                    <DmAvatar
                      name={thread.conversation.participants.find((p) => p.userId !== thread.me)?.displayName ?? "Group"}
                      color={thread.conversation.participants.find((p) => p.userId !== thread.me)?.avatarColor}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13.5px] font-bold text-[color:var(--dmc-ink)]">
                        {thread.conversation.participants.find((p) => p.userId !== thread.me)?.displayName ?? thread.conversation.title ?? "Group"}
                      </p>
                      <p className="truncate text-[10px] font-semibold text-[color:var(--dmc-ink3)]">
                        {thread.conversation.participants.length} participant{thread.conversation.participants.length === 1 ? "" : "s"}
                      </p>
                    </div>
                  </>
                ) : <DmSkeleton h={40} w={40} className="!rounded-[15px]" />}
              </div>
            </DmCard>

            <DmCard flat className="flex flex-col !p-2.5" style={{ minHeight: 320 }}>
              <div className="dmv-scroll flex-1 space-y-1.5" style={{ maxHeight: "52vh" }}>
                {threadLoading && Array.from({ length: 4 }).map((_, i) => <DmSkeleton key={i} h={44} />)}
                {thread?.messages.slice(-80).map((m) => {
                  const mine = m.senderId === thread.me;
                  return (
                    <div key={m.id} className={cn("flex items-end gap-2", mine && "flex-row-reverse")}>
                      <div
                        className="max-w-[78%] rounded-[16px] px-3.5 py-2"
                        style={{
                          background: mine
                            ? "linear-gradient(170deg, color-mix(in srgb, var(--z) 88%, #fff 12%), var(--z))"
                            : "color-mix(in srgb, var(--z) 10%, var(--dmc-base))",
                          color: mine ? "#fff" : "var(--dmc-ink)",
                          boxShadow: mine
                            ? "0 6px 12px -8px color-mix(in srgb, var(--z-deep) 55%, transparent), inset 0 1px 0 rgba(255,255,255,.3)"
                            : "inset 0 1px 0 var(--dmc-hispec), inset 0 -2px 4px -3px var(--dmc-bevel)",
                        }}
                      >
                        {!mine && thread && (
                          <p className="text-[9px] font-bold uppercase tracking-[0.08em] opacity-70">
                            {thread.conversation.participants.find((p) => p.userId === m.senderId)?.displayName.split(" ")[0] ?? "?"}
                          </p>
                        )}
                        <p className="whitespace-pre-wrap break-words text-[12.5px] font-semibold">{m.body}</p>
                        <p className={cn("dmv-num mt-0.5 text-right text-[8.5px]", mine ? "text-white/70" : "opacity-60")}>
                          {new Date(m.sentAt).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}
                        </p>
                      </div>
                      {mine && (
                        <button
                          className="mb-1 grid h-6 w-6 shrink-0 place-items-center rounded-full text-[color:var(--dmc-ink3)] transition-colors hover:text-[#e2574c]"
                          onClick={() => remove.mutate(m.id)}
                          aria-label="Delete message"
                          type="button"
                        >
                          <Trash2 className="h-3 w-3" strokeWidth={2.2} />
                        </button>
                      )}
                    </div>
                  );
                })}
                {thread && thread.messages.length === 0 && !threadLoading && (
                  <DmEmpty icon={MessageSquare} title="No messages yet" hint="Say the first word." />
                )}
                <div ref={threadEndRef} />
              </div>

              <form
                className="mt-2.5 flex items-center gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (draft.trim()) send.mutate(draft.trim());
                }}
              >
                <div className="dmq !h-[44px] flex-1">
                  <input
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder="Write a message…"
                    aria-label="Message"
                  />
                </div>
                <DmButton type="button" icon={Send} onClick={() => draft.trim() && send.mutate(draft.trim())} busy={send.isPending} ariaLabel="Send" />
              </form>
            </DmCard>
          </div>
        ) : (
          <div className="hidden lg:grid">
            <DmCard flat className="grid place-items-center" style={{ minHeight: 320 }}>
              <DmEmpty icon={MessageSquare} title="Pick a conversation" hint="Or open the directory to message anyone in the school." />
            </DmCard>
          </div>
        )}
      </div>
    </DmScreen>
  );
}
