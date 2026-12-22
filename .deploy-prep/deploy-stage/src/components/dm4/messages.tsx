"use client";

import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, MessageSquare, Send, Trash2, UserSearch, Users } from "lucide-react";
import { api } from "@/lib/store";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import {
  fmtWhen, TAvatar, TBtn, TCard, TChip, TEmpty, TErr, TGem, TScreen, TSearch, TSkel, TTabs,
} from "./kit";

/* ============================================================
   DM4 MESSAGES — the console chat on the real conversation
   engine. Threads poll live, every send is a real write.
   ============================================================ */

type Conversation = {
  id: string; type: string; title: string | null;
  other: { userId: string; displayName: string; avatarColor: string | null; role: string } | null;
  participantCount: number;
  unreadCount: number;
  unread: boolean;
  lastMessage: { body: string; senderName: string; sentAt: string } | null;
};
type Contact = {
  userId: string; displayName: string; role: string; avatarColor: string | null;
  sectionLabel: string; isTeacher: boolean;
};
type ThreadData = {
  conversation: {
    id: string; type: string; title: string | null;
    participants: { userId: string; displayName: string; avatarColor: string | null; role: string }[];
  };
  messages: { id: string; senderId: string; body: string; sentAt: string; readAt: string | null }[];
  me: string;
};

export function Dm4Messages() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [tab, setTab] = useState<"chats" | "contacts">("chats");
  const [q, setQ] = useState("");
  const [roleFilter, setRoleFilter] = useState<"ALL" | "TEACHER" | "STUDENT">("ALL");
  const [picked, setPicked] = useState<string | null>(null);
  const [draft, setDraft] = useState("");

  const convs = useQuery<{ conversations: Conversation[] }>({
    queryKey: ["dm4-chat"],
    queryFn: () => api<{ conversations: Conversation[] }>("/api/chat"),
    staleTime: 8_000,
    refetchInterval: 15_000,
  });
  const contacts = useQuery<{ contacts: Contact[]; total: number }>({
    queryKey: ["dm4-chat-contacts"],
    queryFn: () => api<{ contacts: Contact[]; total: number }>("/api/chat/contacts"),
    staleTime: 20_000,
    enabled: tab === "contacts",
  });
  const thread = useQuery<ThreadData>({
    queryKey: ["dm4-chat-thread", picked],
    queryFn: () => api<ThreadData>(`/api/chat/conversations/${picked}/messages`),
    enabled: !!picked,
    refetchInterval: 5_000,
  });

  const send = useMutation({
    mutationFn: (body: string) =>
      api(`/api/chat/conversations/${picked}/messages`, { method: "POST", body: JSON.stringify({ body }) }),
    onSuccess: () => {
      setDraft("");
      qc.invalidateQueries({ queryKey: ["dm4-chat-thread", picked] });
      qc.invalidateQueries({ queryKey: ["dm4-chat"] });
    },
    onError: (e) => toast({ title: "Could not send", description: (e as Error).message, variant: "destructive" }),
  });

  const remove = useMutation({
    mutationFn: (messageId: string) => api(`/api/chat/messages/${messageId}`, { method: "DELETE" }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["dm4-chat-thread", picked] });
      toast({ title: "Message deleted" });
    },
    onError: (e) => toast({ title: "Could not delete", description: (e as Error).message, variant: "destructive" }),
  });

  const startWith = useMutation({
    mutationFn: (userId: string) =>
      api<{ id: string }>("/api/chat/conversations", { method: "POST", body: JSON.stringify({ withUserId: userId }) }),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ["dm4-chat"] });
      setTab("chats");
      setPicked(res.id);
    },
    onError: (e) => toast({ title: "Could not open", description: (e as Error).message, variant: "destructive" }),
  });

  const needle = q.trim().toLowerCase();
  const filteredConvs = (convs.data?.conversations ?? []).filter((c) =>
    !needle || (c.title ?? c.other?.displayName ?? "").toLowerCase().includes(needle));
  const filteredContacts = (contacts.data?.contacts ?? []).filter((c) => {
    if (roleFilter === "TEACHER" && !c.isTeacher) return false;
    if (roleFilter === "STUDENT" && c.role !== "STUDENT") return false;
    return !needle || c.displayName.toLowerCase().includes(needle) || c.sectionLabel.toLowerCase().includes(needle);
  });
  const teacherCount = (contacts.data?.contacts ?? []).filter((c) => c.isTeacher).length;

  const activeConv = convs.data?.conversations.find((c) => c.id === picked) ?? null;
  const unreadTotal = (convs.data?.conversations ?? []).reduce((s, c) => s + c.unreadCount, 0);

  const endRef = useRef<HTMLDivElement>(null);
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [thread.data?.messages.length, picked]);

  /* ---------- the thread (right pane / mobile drill) ---------- */
  const threadPane = picked ? (
    <TCard className="p-0 overflow-hidden flex flex-col h-[min(72dvh,640px)]">
      <div className="flex items-center gap-2.5 px-4 py-3 border-b" style={{ borderColor: "var(--tv-edge)" }}>
        <TBtn variant="ghost" size="ico" icon={ArrowLeft} className="lg:hidden" onClick={() => setPicked(null)} ariaLabel="Back to conversations" title="Back" />
        {activeConv?.other ? (
          <TAvatar name={activeConv.other.displayName} color={activeConv.other.avatarColor} size="sm" />
        ) : (
          <TGem icon={Users} sm soft />
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate font-[800] font-bricolage text-[14px]">
            {activeConv?.title ?? activeConv?.other?.displayName ?? "Conversation"}
          </p>
          <p className="tv-num text-[10px] text-[var(--tv-ink-3)]">
            {activeConv?.type === "DIRECT" ? "direct message" : `${activeConv?.participantCount ?? 0} participants`}
          </p>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto tv-scroll px-3 py-3 flex flex-col gap-2.5">
        {thread.isLoading ? (
          Array.from({ length: 5 }).map((_, i) => (
            <TSkel key={i} h={40} className={cn("w-2/3 !rounded-[16px]", i % 2 && "ml-auto")} />
          ))
        ) : thread.isError ? (
          <TErr msg={(thread.error as Error).message} retry={() => thread.refetch()} cap="Could not load the thread" />
        ) : thread.data && thread.data.messages.length > 0 ? (
          thread.data.messages.map((m) => {
            const mine = m.senderId === thread.data?.me;
            const sender = thread.data.conversation.participants.find((p) => p.userId === m.senderId);
            return (
              <div key={m.id} className={cn("group flex flex-col gap-0.5", mine ? "items-end" : "items-start")}>
                <div className={cn("tbub", mine ? "tbub--me" : "tbub--them")}>
                  {!mine && sender && (
                    <span className="mb-0.5 block text-[10px] font-[800]" style={{ color: "var(--z)" }}>{sender.displayName}</span>
                  )}
                  {m.body}
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="tv-num text-[9px] text-[var(--tv-ink-3)]">{fmtWhen(m.sentAt)}</span>
                  {mine && (
                    <button type="button" className="opacity-0 group-hover:opacity-100 transition-opacity text-rose-600 dark:text-rose-400"
                      onClick={() => remove.mutate(m.id)} aria-label="Delete message" title="Delete message">
                      <Trash2 className="h-3 w-3" strokeWidth={2.2} />
                    </button>
                  )}
                </div>
              </div>
            );
          })
        ) : (
          <TEmpty icon={MessageSquare} cap="No messages yet" sub="Say the first word." />
        )}
        <div ref={endRef} />
      </div>

      <form className="flex items-center gap-2 p-3 border-t" style={{ borderColor: "var(--tv-edge)" }}
        onSubmit={(e) => { e.preventDefault(); const body = draft.trim(); if (body) send.mutate(body); }}>
        <input className="tfield flex-1" value={draft} onChange={(e) => setDraft(e.target.value)}
          placeholder="Write a message…" aria-label="Message" />
        <TBtn type="submit" size="ico" icon={Send} busy={send.isPending} ariaLabel="Send message" title="Send" />
      </form>
    </TCard>
  ) : null;

  /* ---------- the list (left pane) ---------- */
  const listPane = (
    <div className="flex flex-col gap-3 min-w-0">
      <TSearch value={q} onChange={setQ} placeholder={tab === "chats" ? "Search conversations…" : "Search people…"} />
      <TTabs ariaLabel="Message desks"
        items={[
          { key: "chats", label: "Conversations", icon: MessageSquare, count: convs.data?.conversations.length },
          { key: "contacts", label: "Contacts", icon: UserSearch, count: contacts.data?.total },
        ]}
        value={tab} onChange={setTab} />
      {tab === "contacts" && (
        <div className="flex flex-wrap gap-1.5">
          {([
            { key: "ALL" as const, label: `Everyone ${contacts.data?.total ?? ""}` },
            { key: "TEACHER" as const, label: `Teachers ${teacherCount}` },
            { key: "STUDENT" as const, label: "Students" },
          ]).map((f) => (
            <button key={f.key} type="button" className={cn("tkey", roleFilter === f.key && "tkey--on")}
              onClick={() => setRoleFilter(f.key)} aria-pressed={roleFilter === f.key}>
              {f.label}
            </button>
          ))}
        </div>
      )}

      {convs.isError && tab === "chats" && <TErr msg={(convs.error as Error).message} retry={() => convs.refetch()} cap="Could not load chats" />}
      {contacts.isError && tab === "contacts" && <TErr msg={(contacts.error as Error).message} retry={() => contacts.refetch()} cap="Could not load contacts" />}

      {tab === "chats" ? (
        <TCard className="p-2 sm:p-3">
          {convs.isLoading ? (
            <div className="flex flex-col gap-2 p-1">
              {Array.from({ length: 6 }).map((_, i) => <TSkel key={i} h={54} />)}
            </div>
          ) : filteredConvs.length === 0 ? (
            <TEmpty icon={MessageSquare} cap="No conversations" sub="Open a contact to start one."
              action={<TBtn size="sm" variant="ghost" onClick={() => setTab("contacts")}>Find people</TBtn>} />
          ) : (
            <div className="flex flex-col gap-1 max-h-[62vh] overflow-y-auto tv-scroll pr-1">
              {filteredConvs.map((c) => (
                <button key={c.id} type="button" className={cn("trow", picked === c.id && "trow--drag")}
                  onClick={() => setPicked(c.id)} aria-label={`Open conversation with ${c.title ?? c.other?.displayName ?? "group"}`}>
                  {c.other ? (
                    <TAvatar name={c.other.displayName} color={c.other.avatarColor} size="sm" />
                  ) : (
                    <TGem icon={Users} sm soft />
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[12.5px] font-[700]">{c.title ?? c.other?.displayName ?? "Group"}</span>
                    <span className="block truncate text-[10.5px] text-[var(--tv-ink-3)]">
                      {c.lastMessage ? `${c.lastMessage.senderName.split(" ")[0]}: ${c.lastMessage.body}` : "no messages yet"}
                    </span>
                  </span>
                  {c.unreadCount > 0 && <TChip tone="zone">{c.unreadCount}</TChip>}
                  <span className="tv-num shrink-0 text-[9px] text-[var(--tv-ink-3)]">
                    {c.lastMessage ? fmtWhen(c.lastMessage.sentAt) : ""}
                  </span>
                </button>
              ))}
            </div>
          )}
        </TCard>
      ) : (
        <TCard className="p-2 sm:p-3">
          {contacts.isLoading ? (
            <div className="flex flex-col gap-2 p-1">
              {Array.from({ length: 6 }).map((_, i) => <TSkel key={i} h={54} />)}
            </div>
          ) : filteredContacts.length === 0 ? (
            <TEmpty icon={UserSearch} cap="No one matches" sub="Adjust the filter or search." />
          ) : (
            <div className="flex flex-col gap-1 max-h-[62vh] overflow-y-auto tv-scroll pr-1">
              {filteredContacts.map((c) => (
                <button key={c.userId} type="button" className="trow" onClick={() => startWith.mutate(c.userId)}
                  aria-label={`Message ${c.displayName}`}>
                  <TAvatar name={c.displayName} color={c.avatarColor} size="sm" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[12.5px] font-[700]">{c.displayName}</span>
                    <span className="block truncate text-[10.5px] text-[var(--tv-ink-3)]">{c.sectionLabel}</span>
                  </span>
                  <TChip tone="mute">{c.role.replace("_", " ").toLowerCase()}</TChip>
                </button>
              ))}
            </div>
          )}
        </TCard>
      )}
    </div>
  );

  return (
    <TScreen zone="lime" overline="Director Mode · Communications" icon={MessageSquare}
      title={activeConv ? (activeConv.title ?? activeConv.other?.displayName ?? "Conversation") : "Messages"}
      sub={activeConv ? undefined : "direct lines to every teacher and student"}
      onBack={picked && activeConv ? () => setPicked(null) : undefined}
      backLabel="Conversations"
      pills={
        <>
          <TChip tone="zone" dot>{convs.data?.conversations.length ?? "…"} chats</TChip>
          {unreadTotal > 0 && <TChip tone="warn">{unreadTotal} unread</TChip>}
        </>
      }
    >
      <div className="grid gap-3 lg:grid-cols-[340px_minmax(0,1fr)] mt-4">
        {/* list — full width on mobile until a thread opens */}
        <div className={picked ? "hidden lg:block" : undefined}>{listPane}</div>
        {threadPane ?? (
          <div className="hidden lg:block">
            <TCard className="h-[min(72dvh,640px)] grid place-items-center">
              <TEmpty icon={MessageSquare} cap="Pick a conversation" sub="Or open a contact to start a new one." />
            </TCard>
          </div>
        )}
      </div>
    </TScreen>
  );
}
