"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowLeft, BookOpen, CalendarHeart, CalendarDays, Check, CheckCheck, ChevronDown, ChevronLeft,
  ChevronRight, ChevronUp, Clock, Copy, Download, FileText, Forward, ImagePlus, Inbox, Info,
  ListChecks, Loader2, MapPin, Megaphone, MessageSquare, Mic, MoreVertical, Paperclip, Reply,
  Search, Send, Trash2, Trophy, Users, X,
} from "lucide-react";
import { api, getClientSessionToken, useNav } from "@/lib/store";
import {
  EmptyState, ErrorState, InitialsAvatar, SkeletonBlock, SubjectIcon, titleCaseName,
} from "@/components/school/atoms";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

/* ============================== types ============================== */

type SubjectRef = { id: string; name: string; code: string; color: string; icon: string };
type PersonRef = { id: string; displayName: string; avatarColor: string | null; role: string };
type Attachment = { id: string; name: string; mime: string; size: number };

type Conversation = {
  id: string;
  type: "DIRECT" | "CLASS_GROUP" | "SUBJECT_GROUP";
  title: string | null;
  subject: SubjectRef | null;
  sectionId: string | null;
  other: PersonRef | null;
  participantCount: number;
  unreadCount?: number;
  lastMessage: {
    body: string; senderId: string; senderName: string; sentAt: string;
    hasContext: boolean; hasAttachment: boolean; attachment: Attachment | null;
  } | null;
  unread: boolean;
};

type Contact = {
  userId: string;
  displayName: string;
  role: string;
  avatarColor: string | null;
  sectionLabel: string;
  isTeacher: boolean;
};

type MsgContext = Partial<{
  subject: string; assessment: string; score: number; maxScore: number;
  date: string; student: string; color: string; title: string; location: string;
}>;

type ThreadMessage = {
  id: string;
  senderId: string;
  body: string;
  contextType: string | null;
  context: MsgContext | null;
  parentId: string | null;
  parent: { id: string; body: string; senderName: string } | null;
  forwardedFromId: string | null;
  forwardedFrom: { id: string; body: string; senderName: string } | null;
  attachmentId: string | null;
  attachment: Attachment | null;
  sentAt: string;
  readAt: string | null;
};

type ThreadData = {
  conversation: {
    id: string;
    type: string;
    title: string | null;
    subject: SubjectRef | null;
    sectionLabel: string | null;
    participants: { userId: string; displayName: string; avatarColor: string | null; role: string; studentId: string | null }[];
  };
  messages: ThreadMessage[];
  me: string;
};

type Boot = { user: { id: string; role: string; displayName: string; avatarColor: string | null } };

type ChatView = "chats" | "contacts" | "conversation";

/* ============================== helpers ============================== */

/** Telegram-emerald bubble — one solid deep green, white ink (readable light + dark) */
const MINE_BUBBLE = "#047857";

function firstName(displayName: string): string {
  const parts = displayName.trim().split(/\s+/);
  if (parts.length > 1 && /^(mr|mrs|ms|dr|sr|fr|prof)$/i.test(parts[0].replace(/\./g, ""))) return parts[1];
  return parts[0] ?? displayName;
}

function sameDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

function dayLabel(d: Date): string {
  const now = new Date();
  if (sameDay(d, now)) return "Today";
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (sameDay(d, yesterday)) return "Yesterday";
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "long" });
}

/** "9:11 AM" — Telegram-style compact stamp */
function fmtTime(iso: string): string {
  return new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", hour12: true });
}

/** chats-list stamp: "14:02" today · "Yesterday" · "Sep 12" */
function listTime(iso: string): string {
  const d = new Date(iso);
  const now = new Date();
  if (sameDay(d, now)) return fmtTime(iso);
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (sameDay(d, yesterday)) return "Yesterday";
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

function fmtCardDate(value: string): string {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

function fmtSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 102.4) / 10} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function convTitle(c: Conversation): string {
  if (c.type === "DIRECT") return c.other ? titleCaseName(c.other.displayName) : "Conversation";
  return c.title ?? "Conversation";
}

function contactSubtitle(c: Contact): string {
  if (c.isTeacher) return `${c.sectionLabel} Teacher`;
  if (c.role === "STUDENT") return `Grade ${c.sectionLabel}`;
  return c.sectionLabel; // Director · Principal · Academic Office
}

function previewText(c: Conversation, me: string | undefined): string {
  const lm = c.lastMessage;
  if (!lm) return "Tap to start chatting";
  let prefix = "";
  if (lm.senderId === me) prefix = "You: ";
  else if (c.type !== "DIRECT" && lm.senderName) prefix = `${firstName(titleCaseName(lm.senderName))}: `;
  if (lm.hasAttachment) {
    const a = lm.attachment;
    if (a?.mime.startsWith("image/")) return `${prefix}📎 Photo`;
    return `${prefix}📎 ${a?.name ?? "File"}`;
  }
  if (!lm.body) return `${prefix}📎 Attachment`;
  return prefix + lm.body;
}

/** a one-line label for a message (reply previews, forward previews, menus) */
function messageLabel(m: ThreadMessage): string {
  if (m.body) return m.body.slice(0, 120);
  if (m.attachment) return m.attachment.mime.startsWith("image/") ? "📎 Photo" : `📎 ${m.attachment.name}`;
  return "Message";
}

/** fetch a file as an auth'd blob URL (works even when cookies are blocked in iframes) */
function useFileUrl(fileId: string | null | undefined): { url: string | null; loading: boolean } {
  const [url, setUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    let alive = true;
    let created: string | null = null;
    if (!fileId) return;
    const token = getClientSessionToken();
    void (async () => {
      setUrl(null);
      setLoading(true);
      try {
        const res = await fetch(`/api/files/${fileId}`, { headers: token ? { "x-session-token": token } : {} });
        if (!res.ok) throw new Error("unavailable");
        const blob = await res.blob();
        if (!alive) return;
        created = URL.createObjectURL(blob);
        setUrl(created);
      } catch {
        /* stays null — the tile shows a fallback */
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
      if (created) URL.revokeObjectURL(created);
    };
  }, [fileId]);
  return { url: fileId ? url : null, loading: fileId ? loading : false };
}

async function downloadAttachment(a: Attachment, onError: () => void): Promise<void> {
  try {
    const token = getClientSessionToken();
    const res = await fetch(`/api/files/${a.id}`, { headers: token ? { "x-session-token": token } : {} });
    if (!res.ok) throw new Error("download failed");
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = a.name;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  } catch {
    onError();
  }
}

async function copyText(text: string, onDone: (ok: boolean) => void): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
    onDone(true);
    return;
  } catch {
    // clipboard API blocked (iframe) — textarea fallback
  }
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    ta.remove();
    onDone(ok);
  } catch {
    onDone(false);
  }
}

/* ============================== shared bits ============================== */

function ConvAvatar({ conv, size = 44 }: { conv: Conversation; size?: number }) {
  if (conv.type === "DIRECT" && conv.other) {
    return <InitialsAvatar name={conv.other.displayName} color={conv.other.avatarColor} size={size} />;
  }
  if (conv.type === "SUBJECT_GROUP" && conv.subject) {
    return (
      <div
        className="flex shrink-0 items-center justify-center rounded-[36%] text-white"
        style={{
          width: size,
          height: size,
          background: conv.subject.color,
        }}
        aria-hidden
      >
        <SubjectIcon icon={conv.subject.icon} style={{ width: size * 0.46, height: size * 0.46 }} />
      </div>
    );
  }
  return (
    <div
      className="flex shrink-0 items-center justify-center rounded-[36%] text-white"
      style={{
        width: size,
        height: size,
        background: "var(--acc)",
      }}
      aria-hidden
    >
      <Users style={{ width: size * 0.44, height: size * 0.44 }} strokeWidth={1.9} />
    </div>
  );
}

/** opaline glass bottom sheet used by message actions / forwarding / attachments */
function SheetShell({
  open, onClose, label, children,
}: {
  open: boolean; onClose: () => void; label: string; children: React.ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (typeof document === "undefined") return null;
  return createPortal(
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            className="fixed inset-0 z-[90] bg-black/45"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            aria-hidden
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={label}
            className="op-sheet fixed inset-x-0 bottom-0 z-[95] mx-auto w-full max-w-xl overflow-hidden"
            initial={{ y: "104%" }}
            animate={{ y: 0 }}
            exit={{ y: "104%" }}
            transition={{ type: "spring", stiffness: 380, damping: 36 }}
          >
            <div className="mx-auto mt-2.5 h-1 w-10 rounded-full" style={{ background: "var(--op-edge-strong)" }} aria-hidden />
            {children}
          </motion.div>
        </>
      )}
    </AnimatePresence>,
    document.body,
  );
}

/* ============================== ChatScreen ============================== */

export function ChatScreen({ embedded = false }: { embedded?: boolean }) {
  const nav = useNav();
  const { toast } = useToast();
  const qc = useQueryClient();

  const [view, setView] = useState<ChatView>("chats");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [appliedParam, setAppliedParam] = useState<string | null>(null);

  const [chatSearch, setChatSearch] = useState("");
  const [listFilter, setListFilter] = useState<"all" | "unread" | "groups">("all");
  const [contactSearch, setContactSearch] = useState("");

  const [replyTo, setReplyTo] = useState<ThreadMessage | null>(null);
  const [actionMsg, setActionMsg] = useState<ThreadMessage | null>(null);
  /* the forward queue — one message, or many when multi-selecting */
  const [forwardQueue, setForwardQueue] = useState<ThreadMessage[] | null>(null);
  const [attachSheetOpen, setAttachSheetOpen] = useState(false);
  const [uploadState, setUploadState] = useState<{ name: string; kind: "photo" | "file" } | null>(null);
  const [openingUserId, setOpeningUserId] = useState<string | null>(null);
  const [forwardBusy, setForwardBusy] = useState(false);

  /* Telegram-style multi-select over the thread */
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const photoInputRef = useRef<HTMLInputElement>(null);
  const docInputRef = useRef<HTMLInputElement>(null);

  /* ---------- queries ---------- */

  const conversationsQuery = useQuery<{ conversations: Conversation[] }>({
    queryKey: ["chat-conversations"],
    queryFn: () => api<{ conversations: Conversation[] }>("/api/chat"),
    refetchInterval: 5000,
  });

  const contactsQuery = useQuery<{ contacts: Contact[]; total: number }>({
    queryKey: ["chat-contacts"],
    queryFn: () => api<{ contacts: Contact[]; total: number }>("/api/chat/contacts"),
    enabled: view === "contacts" || forwardQueue !== null,
    staleTime: 60_000,
  });

  const bootQuery = useQuery<Boot>({
    queryKey: ["bootstrap"],
    queryFn: () => api<Boot>("/api/bootstrap"),
  });

  const me = bootQuery.data?.user.id;

  const threadQuery = useQuery<ThreadData>({
    queryKey: ["chat-thread", selectedId],
    queryFn: () => api<ThreadData>(`/api/chat/conversations/${selectedId}/messages`),
    enabled: !!selectedId && view === "conversation",
    refetchInterval: selectedId && view === "conversation" ? 5000 : false,
  });

  // deep link from the notification centre ("chat:<id>")
  const requestedConversationId = nav.params.conversationId ? String(nav.params.conversationId) : null;
  if (requestedConversationId && requestedConversationId !== appliedParam) {
    setAppliedParam(requestedConversationId);
    setSelectedId(requestedConversationId);
    setView("conversation");
  }

  // the GET marks the thread read server-side — refresh list + badges once per open
  const markedRef = useRef<string | null>(null);
  useEffect(() => {
    if (!selectedId || !threadQuery.data) return;
    if (markedRef.current === selectedId) return;
    markedRef.current = selectedId;
    qc.invalidateQueries({ queryKey: ["chat-conversations"] });
    qc.invalidateQueries({ queryKey: ["bootstrap"] });
  }, [selectedId, threadQuery.data, qc]);

  /* ---------- send (optimistic) ---------- */

  const send = useMutation<
    { message: { id: string; sentAt: string } },
    Error,
    { convId: string; text: string; parentId?: string | null },
    { prev?: ThreadData; convId: string }
  >({
    mutationFn: ({ convId, text, parentId }) =>
      api<{ message: { id: string; sentAt: string } }>(`/api/chat/conversations/${convId}/messages`, {
        method: "POST",
        body: JSON.stringify({ body: text, ...(parentId ? { parentId } : {}) }),
      }),
    onMutate: async ({ convId, text, parentId }) => {
      await qc.cancelQueries({ queryKey: ["chat-thread", convId] });
      const prev = qc.getQueryData<ThreadData>(["chat-thread", convId]);
      if (prev) {
        const replyParent = parentId ? prev.messages.find((m) => m.id === parentId) : null;
        qc.setQueryData<ThreadData>(["chat-thread", convId], {
          ...prev,
          messages: [
            ...prev.messages,
            {
              id: `optimistic-${Date.now()}`,
              senderId: prev.me,
              body: text,
              contextType: null,
              context: null,
              parentId: parentId ?? null,
              parent: replyParent
                ? { id: replyParent.id, body: replyParent.body, senderName: replyParent.parent?.senderName ?? senderNameOf(prev, replyParent.senderId) }
                : null,
              forwardedFromId: null,
              forwardedFrom: null,
              attachmentId: null,
              attachment: null,
              sentAt: new Date().toISOString(),
              readAt: null,
            },
          ],
        });
      }
      return { prev, convId };
    },
    onError: (err, _vars, ctx) => {
      if (ctx?.prev) qc.setQueryData(["chat-thread", ctx.convId], ctx.prev);
      toast({ title: "Message not sent", description: err.message || "Try again in a moment.", variant: "destructive" });
    },
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: ["chat-thread", vars.convId] });
      qc.invalidateQueries({ queryKey: ["chat-conversations"] });
    },
  });

  /* ---------- open / delete ---------- */

  const openConversation = useMutation<{ id: string }, Error, string>({
    mutationFn: (withUserId) =>
      api<{ id: string }>("/api/chat/conversations", { method: "POST", body: JSON.stringify({ withUserId }) }),
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ["chat-conversations"] });
      exitSelection();
      setSelectedId(data.id);
      setView("conversation");
      setContactSearch("");
    },
    onError: (err) => {
      toast({ title: "Could not open chat", description: err.message, variant: "destructive" });
    },
  });

  const deleteMessage = useMutation<{ ok: boolean }, Error, { messageId: string; convId: string; silent?: boolean }>({
    mutationFn: ({ messageId }) => api<{ ok: boolean }>(`/api/chat/messages/${messageId}`, { method: "DELETE" }),
    onSuccess: (_data, vars) => {
      if (!vars.silent) toast({ title: "Message deleted" });
      if (replyTo?.id === vars.messageId) setReplyTo(null);
      qc.invalidateQueries({ queryKey: ["chat-thread", vars.convId] });
      qc.invalidateQueries({ queryKey: ["chat-conversations"] });
    },
    onError: (err) => {
      toast({ title: "Could not delete", description: err.message, variant: "destructive" });
    },
  });

  /* ---------- file upload + send ---------- */

  async function sendFile(file: File) {
    if (!selectedId) return;
    setUploadState({ name: file.name, kind: file.type.startsWith("image/") ? "photo" : "file" });
    try {
      const fd = new FormData();
      fd.append("file", file);
      const token = getClientSessionToken();
      // FormData sets its own Content-Type — never set it manually here
      const res = await fetch("/api/uploads", {
        method: "POST",
        headers: token ? { "x-session-token": token } : undefined,
        body: fd,
      });
      if (!res.ok) {
        let message = "Upload failed";
        try {
          const data = (await res.json()) as { error?: string };
          if (data?.error) message = data.error;
        } catch {}
        throw new Error(message);
      }
      const asset = (await res.json()) as Attachment;
      await api(`/api/chat/conversations/${selectedId}/messages`, {
        method: "POST",
        body: JSON.stringify({ attachmentId: asset.id, ...(replyTo ? { parentId: replyTo.id } : {}) }),
      });
      setReplyTo(null);
      qc.invalidateQueries({ queryKey: ["chat-thread", selectedId] });
      qc.invalidateQueries({ queryKey: ["chat-conversations"] });
    } catch (e) {
      toast({ title: "File not sent", description: e instanceof Error ? e.message : "Try again.", variant: "destructive" });
    } finally {
      setUploadState(null);
    }
  }

  function onFilePicked(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0] ?? null;
    e.target.value = ""; // allow re-picking the same file
    if (file) void sendFile(file);
  }

  /* ---------- forward ---------- */

  async function doForward(target: { kind: "conversation"; id: string } | { kind: "user"; userId: string }) {
    const queue = forwardQueue ?? [];
    if (!queue.length) return;
    setForwardBusy(true);
    try {
      let convId: string;
      if (target.kind === "conversation") {
        convId = target.id;
      } else {
        const res = await api<{ id: string }>("/api/chat/conversations", {
          method: "POST",
          body: JSON.stringify({ withUserId: target.userId }),
        });
        convId = res.id;
      }
      for (const msg of queue) {
        await api(`/api/chat/conversations/${convId}/messages`, {
          method: "POST",
          body: JSON.stringify({ forwardedFromId: msg.id }),
        });
      }
      toast({ title: queue.length > 1 ? `${queue.length} messages forwarded` : "Forwarded" });
      setForwardQueue(null);
      qc.invalidateQueries({ queryKey: ["chat-conversations"] });
      if (convId === selectedId) qc.invalidateQueries({ queryKey: ["chat-thread", convId] });
    } catch (e) {
      toast({ title: "Could not forward", description: e instanceof Error ? e.message : "Try again.", variant: "destructive" });
    } finally {
      setForwardBusy(false);
    }
  }

  /* ---------- selection mode + batch actions ---------- */

  function toggleSelect(id: string) {
    setSelectedIds((v) => (v.includes(id) ? v.filter((x) => x !== id) : [...v, id]));
  }

  function enterSelection(seed?: ThreadMessage) {
    setSelectedIds(seed ? [seed.id] : []);
    setSelectionMode(true);
  }

  function exitSelection() {
    setSelectionMode(false);
    setSelectedIds([]);
  }

  function selectedMessages(): ThreadMessage[] {
    if (!selectedId) return [];
    const data = qc.getQueryData<ThreadData>(["chat-thread", selectedId]);
    if (!data) return [];
    return selectedIds
      .map((id) => data.messages.find((m) => m.id === id))
      .filter((m): m is ThreadMessage => !!m);
  }

  function batchCopy() {
    const msgs = selectedMessages();
    if (!msgs.length) return;
    const text = msgs.map((m) => m.body || (m.attachment ? `📎 ${m.attachment.name}` : "Message")).join("\n\n");
    void copyText(text, (ok) =>
      toast(
        ok
          ? { title: `${msgs.length} message${msgs.length > 1 ? "s" : ""} copied` }
          : { title: "Copy not available here", variant: "destructive" },
      ),
    );
    exitSelection();
  }

  function batchForward() {
    const msgs = selectedMessages();
    if (!msgs.length) return;
    exitSelection();
    setForwardQueue(msgs);
  }

  function batchDelete() {
    const msgs = selectedMessages();
    if (!msgs.length || !selectedId) return;
    exitSelection();
    for (const m of msgs) deleteMessage.mutate({ messageId: m.id, convId: selectedId, silent: true });
    toast({ title: `${msgs.length} message${msgs.length > 1 ? "s" : ""} deleted` });
  }

  function closeThread() {
    exitSelection();
    setView("chats");
    qc.invalidateQueries({ queryKey: ["chat-conversations"] });
  }

  /* ---------- derived ---------- */

  const conversations = conversationsQuery.data?.conversations ?? [];
  const contacts = contactsQuery.data?.contacts ?? [];
  const totalUnread = conversations.reduce((s, c) => s + (c.unreadCount ?? 0), 0);

  const filteredConversations = useMemo(() => {
    const q = chatSearch.trim().toLowerCase();
    return conversations.filter((c) => {
      if (listFilter === "unread" && !c.unread) return false;
      if (listFilter === "groups" && c.type === "DIRECT") return false;
      if (!q) return true;
      return (
        convTitle(c).toLowerCase().includes(q) ||
        (c.lastMessage?.body ?? "").toLowerCase().includes(q) ||
        (c.lastMessage?.attachment?.name ?? "").toLowerCase().includes(q)
      );
    });
  }, [conversations, chatSearch, listFilter]);

  const groupedContacts = useMemo(() => {
    const q = contactSearch.trim().toLowerCase();
    const filtered = contacts.filter((c) => titleCaseName(c.displayName).toLowerCase().includes(q));
    const groups = new Map<string, Contact[]>();
    for (const c of filtered) {
      const name = titleCaseName(c.displayName);
      const letter = (firstName(name)[0] ?? "#").toUpperCase();
      const key = /[A-Z]/.test(letter) ? letter : "#";
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key)!.push(c);
    }
    return [...groups.entries()].sort(([a], [b]) => a.localeCompare(b));
  }, [contacts, contactSearch]);

  /* ---------- render ---------- */

  return (
    <div className="op-acc-green mx-auto w-full max-w-xl px-3 pt-2.5 sm:px-4">
      <div className="flex h-[calc(100dvh-11rem)] min-h-[460px] max-h-[calc(100dvh-20.75rem)] flex-col lg:h-[calc(100dvh-9.5rem)] lg:max-h-none">
        {view === "chats" && (
          <ChatsView
            hideMasthead={embedded}
            conversations={conversations}
            filtered={filteredConversations}
            me={me}
            search={chatSearch}
            onSearch={setChatSearch}
            filter={listFilter}
            onFilter={setListFilter}
            totalUnread={totalUnread}
            isLoading={conversationsQuery.isLoading}
            error={conversationsQuery.error?.message ?? null}
            onRetry={() => conversationsQuery.refetch()}
            onOpenConversation={(id) => {
              setSelectedId(id);
              setView("conversation");
            }}
            onOpenContacts={() => setView("contacts")}
          />
        )}

        {view === "contacts" && (
          <ContactsView
            groups={groupedContacts}
            total={contacts.length}
            search={contactSearch}
            onSearch={setContactSearch}
            onBack={() => setView("chats")}
            openingUserId={openingUserId}
            onOpenContact={(userId) => {
              setOpeningUserId(userId);
              openConversation.mutate(userId, { onSettled: () => setOpeningUserId(null) });
            }}
          />
        )}

      </div>

      {/* ---- the opened thread: the full-screen Telegram takeover ----
          portaled above the shell chrome (top bar · bottom dock · Top 50
          FAB), slides in from the right, slides back to the inbox */}
      <ActiveChatPortal
        open={view === "conversation" && !!selectedId}
        query={threadQuery}
        role={bootQuery.data?.user.role ?? null}
        onBack={closeThread}
        replyTo={replyTo}
        onOpenActions={setActionMsg}
        onSend={(text) => {
          if (!selectedId) return;
          send.mutate({ convId: selectedId, text, parentId: replyTo?.id ?? null });
          setReplyTo(null);
        }}
        sending={send.isPending}
        uploadState={uploadState}
        onCancelReply={() => setReplyTo(null)}
        onAttach={() => setAttachSheetOpen(true)}
        onQuickPhoto={() => photoInputRef.current?.click()}
        onVoiceTap={() => toast({ title: "Voice notes are coming soon", description: "For now, type a message or attach a file." })}
        selectionMode={selectionMode}
        selectedIds={selectedIds}
        onToggleSelect={toggleSelect}
        onEnterSelection={enterSelection}
        onExitSelection={exitSelection}
        onBatchCopy={batchCopy}
        onBatchForward={batchForward}
        onBatchDelete={batchDelete}
      />

      {/* ---- message actions (reply / copy / forward / delete) ---- */}
      <ActionSheet
        message={actionMsg}
        me={me}
        onClose={() => setActionMsg(null)}
        onReply={(m) => {
          setReplyTo(m);
          setActionMsg(null);
        }}
        onCopy={(m) => {
          void copyText(m.body || m.attachment?.name || "", (ok) =>
            toast(ok ? { title: "Copied to clipboard" } : { title: "Copy not available here", variant: "destructive" }),
          );
          setActionMsg(null);
        }}
        onForward={(m) => {
          setActionMsg(null);
          setForwardQueue([m]);
        }}
        onDelete={(m) => {
          setActionMsg(null);
          if (selectedId) deleteMessage.mutate({ messageId: m.id, convId: selectedId });
        }}
        onSelect={(m) => {
          setActionMsg(null);
          enterSelection(m);
        }}
      />

      {/* ---- forward picker ---- */}
      <ForwardSheet
        sources={forwardQueue}
        conversations={conversations.filter((c) => c.type === "DIRECT")}
        contacts={contacts}
        busy={forwardBusy}
        onClose={() => setForwardQueue(null)}
        onPickConversation={(convId) => doForward({ kind: "conversation", id: convId })}
        onPickUser={(userId) => doForward({ kind: "user", userId })}
      />

      {/* ---- photo / document picker ---- */}
      <AttachSheet
        open={attachSheetOpen}
        role={bootQuery.data?.user.role ?? null}
        onClose={() => setAttachSheetOpen(false)}
        onPickPhoto={() => {
          setAttachSheetOpen(false);
          photoInputRef.current?.click();
        }}
        onPickDocument={() => {
          setAttachSheetOpen(false);
          docInputRef.current?.click();
        }}
      />
      <input ref={photoInputRef} type="file" accept="image/*" className="hidden" onChange={onFilePicked} aria-hidden tabIndex={-1} />
      <input ref={docInputRef} type="file" className="hidden" onChange={onFilePicked} aria-hidden tabIndex={-1} />
    </div>
  );
}

function senderNameOf(data: ThreadData, senderId: string): string {
  return titleCaseName(data.conversation.participants.find((p) => p.userId === senderId)?.displayName ?? "Member");
}

/* ============================== chats list ============================== */

function ChatsView({
  conversations, filtered, me, search, onSearch, filter, onFilter, totalUnread,
  isLoading, error, onRetry, onOpenConversation, onOpenContacts, hideMasthead,
}: {
  conversations: Conversation[];
  filtered: Conversation[];
  me: string | undefined;
  search: string;
  onSearch: (v: string) => void;
  filter: "all" | "unread" | "groups";
  onFilter: (v: "all" | "unread" | "groups") => void;
  totalUnread: number;
  isLoading: boolean;
  error: string | null;
  onRetry: () => void;
  onOpenConversation: (id: string) => void;
  onOpenContacts: () => void;
  hideMasthead?: boolean;
}) {
  const reduceMotion = useReducedMotion();
  const chips: { key: "all" | "unread" | "groups"; label: string; count: number }[] = [
    { key: "all", label: "All", count: conversations.length },
    { key: "unread", label: "Unread", count: conversations.filter((c) => c.unread).length },
    { key: "groups", label: "Groups", count: conversations.filter((c) => c.type !== "DIRECT").length },
  ];

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* masthead — hidden when embedded (the host screen owns the header) */}
      {!hideMasthead && (
        <div className="op-rise flex items-center gap-2.5 px-1 pb-2.5 pt-1">
          <h1 className="font-bricolage truncate text-[21px] font-extrabold tracking-tight">Messages</h1>
          {totalUnread > 0 && (
            <span
              className="op-num shrink-0 rounded-full px-2 py-[3px] text-[11px] text-white"
              style={{ background: "#e11d48" }}
            >
              {totalUnread > 99 ? "99+" : totalUnread}
            </span>
          )}
        </div>
      )}

      {/* search + contacts directory toolbar */}
      <div className="flex items-center gap-2 px-1 pb-2.5 pt-1 op-rise op-rise-1">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2" style={{ color: "var(--muted-foreground)" }} aria-hidden />
          <input
            value={search}
            onChange={(e) => onSearch(e.target.value)}
            placeholder="Search chats"
            aria-label="Search conversations"
            className="op-input"
            style={{ borderRadius: "999px", paddingLeft: "2.6rem" }}
          />
        </div>
        <button
          onClick={onOpenContacts}
          className="op-gem-sm op-press flex shrink-0 items-center justify-center"
          style={{ width: 44, height: 44 }}
          aria-label="Open contacts directory"
        >
          <Users className="h-[18px] w-[18px]" strokeWidth={2} />
        </button>
      </div>

      {/* filter chips — compact pill rail, secondary to the list */}
      <div className="flex gap-2 px-1 pb-2.5 op-rise op-rise-2">
        {chips.map((chip) => {
          const on = filter === chip.key;
          return (
            <button
              key={chip.key}
              onClick={() => onFilter(chip.key)}
              className={cn("op-chip", on ? "op-chip-on" : "op-chip-ghost")}
              style={{ fontSize: "11.5px", padding: "0.3rem 0.8rem" }}
              aria-pressed={on}
            >
              {chip.label}
              {chip.count > 0 && chip.key !== "all" && (
                <span className="op-num" style={{ fontSize: "10px" }}>{chip.count}</span>
              )}
            </button>
          );
        })}
      </div>

      {/* the list — avatar-forward porcelain rows, loud unread treatment */}
      <div className="scroll-slim min-h-0 flex-1 overflow-y-auto pb-1">
        {isLoading ? (
          <ChatsSkeleton />
        ) : error ? (
          <div className="p-1">
            <ErrorState message={error} onRetry={onRetry} />
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={Inbox}
            title={conversations.length === 0 ? "No chats yet" : "Nothing here"}
            hint={conversations.length === 0 ? "Find a teacher or classmate and start talking." : "Try a different search or filter."}
            action={
              conversations.length === 0 ? (
                <button
                  onClick={onOpenContacts}
                  className="op-btn op-btn-soft"
                  style={{ padding: "0.6rem 1.25rem", fontSize: "13px" }}
                >
                  Find people
                </button>
              ) : undefined
            }
          />
        ) : (
          <ul role="list" className="space-y-2">
            {filtered.map((c, i) => {
              const count = c.unreadCount ?? 0;
              const isGroup = c.type !== "DIRECT";
              const ringShape = c.type === "DIRECT" ? "9999px" : "44%";
              return (
                <motion.li
                  key={c.id}
                  role="listitem"
                  initial={reduceMotion ? false : { opacity: 0, y: 16, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={
                    reduceMotion
                      ? { duration: 0 }
                      : { type: "spring", stiffness: 420, damping: 30, delay: Math.min(i * 0.035, 0.32) }
                  }
                >
                  <button
                    onClick={() => onOpenConversation(c.id)}
                    className="op-card op-press relative flex w-full items-center gap-3 overflow-hidden text-left transition-transform hover:-translate-y-[3px]"
                    style={{ borderRadius: "1.4rem", padding: "0.65rem 0.9rem 0.65rem 1rem" }}
                  >
                    {c.unread && (
                      <span
                        className="absolute inset-y-3 left-0 w-[4.5px] rounded-r-full"
                        aria-hidden
                        style={{
                          background: "var(--acc)",
                        }}
                      />
                    )}
                    <span className="relative shrink-0">
                      {c.unread && (
                        <span
                          className="absolute -inset-[3px]"
                          aria-hidden
                          style={{
                            borderRadius: ringShape,
                            boxShadow: "0 0 0 2px var(--acc)",
                          }}
                        />
                      )}
                      <ConvAvatar conv={c} size={52} />
                      {count > 0 && (
                        <span
                          className="op-num absolute -right-1 -top-1 grid h-[21px] min-w-[21px] place-items-center rounded-full px-1 text-[11px] font-bold text-white"
                          style={{
                            background: "#e11d48",
                            border: "2px solid var(--card)",
                          }}
                        >
                          {count > 99 ? "99+" : count}
                        </span>
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1.5">
                        <span
                          className={cn("font-bricolage min-w-0 flex-1 truncate text-[14.5px]", c.unread ? "font-extrabold" : "font-bold")}
                          style={{ color: c.unread ? "var(--acc-deep)" : "var(--foreground)" }}
                        >
                          {convTitle(c)}
                        </span>
                        {isGroup && (
                          <span
                            className="grid h-[17px] w-[17px] shrink-0 place-items-center rounded-[7px]"
                            style={{ background: "var(--acc-soft)", color: "var(--acc-deep)" }}
                            aria-hidden
                          >
                            {c.type === "SUBJECT_GROUP" ? (
                              <BookOpen className="h-[11px] w-[11px]" strokeWidth={2.3} />
                            ) : (
                              <Users className="h-[11px] w-[11px]" strokeWidth={2.3} />
                            )}
                          </span>
                        )}
                        <span
                          className="op-num shrink-0"
                          style={{ fontSize: "10px", color: c.unread ? "var(--acc-deep)" : "var(--muted-foreground)" }}
                        >
                          {c.lastMessage ? listTime(c.lastMessage.sentAt) : ""}
                        </span>
                      </span>
                      <span
                        className="mt-0.5 block truncate text-[12.5px]"
                        style={{ color: c.unread ? "var(--foreground)" : "var(--muted-foreground)", fontWeight: c.unread ? 600 : 400 }}
                      >
                        {previewText(c, me)}
                      </span>
                    </span>
                  </button>
                </motion.li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}

function ChatsSkeleton() {
  return (
    <div className="space-y-2 p-1" aria-hidden>
      {Array.from({ length: 7 }).map((_, i) => (
        <div key={i} className="op-card flex items-center gap-3" style={{ borderRadius: "1.4rem", padding: "0.65rem 0.9rem 0.65rem 1rem" }}>
          <SkeletonBlock className="h-[52px] w-[52px] rounded-full" />
          <div className="flex-1 space-y-2">
            <SkeletonBlock className="h-3.5 w-2/5" />
            <SkeletonBlock className="h-3 w-4/5" />
          </div>
        </div>
      ))}
    </div>
  );
}

/* ============================== contacts directory ============================== */

function ContactsView({
  groups, total, search, onSearch, onBack, openingUserId, onOpenContact,
}: {
  groups: [string, Contact[]][];
  total: number;
  search: string;
  onSearch: (v: string) => void;
  onBack: () => void;
  openingUserId: string | null;
  onOpenContact: (userId: string) => void;
}) {
  const reduceMotion = useReducedMotion();
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center gap-2 px-1 pb-2.5 pt-1 op-rise">
        <button
          onClick={onBack}
          className="-ml-1 flex h-11 w-11 items-center justify-center rounded-full transition-transform active:scale-90 hover:bg-[color-mix(in_srgb,var(--acc)_9%,transparent)]"
          aria-label="Back to chats"
        >
          <ChevronLeft className="h-[24px] w-[24px]" strokeWidth={2} />
        </button>
        <div className="min-w-0">
          <h1 className="font-bricolage text-[19px] font-extrabold leading-tight tracking-tight">Contacts</h1>
          <p className="op-num" style={{ fontSize: "10px", color: "var(--muted-foreground)" }}>
            {total} people
          </p>
        </div>
      </div>

      <div className="px-1 pb-2.5">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2" style={{ color: "var(--muted-foreground)" }} aria-hidden />
          <input
            value={search}
            onChange={(e) => onSearch(e.target.value)}
            placeholder="Search people"
            aria-label="Search contacts"
            className="op-input"
            style={{ borderRadius: "999px", paddingLeft: "2.6rem" }}
          />
        </div>
      </div>

      {/* the directory — avatar-forward rows with sticky letter rails */}
      <div className="scroll-slim min-h-0 flex-1 overflow-y-auto pb-1">
        {groups.length === 0 ? (
          <p className="px-6 py-12 text-center text-[12.5px]" style={{ color: "var(--muted-foreground)" }}>
            No one matches “{search.trim()}”.
          </p>
        ) : (
          groups.map(([letter, items]) => (
            <section key={letter} aria-label={`Contacts starting with ${letter}`}>
              <div
                className="sticky top-0 z-10 flex items-center gap-2.5 px-2 py-1.5"
                style={{ background: "color-mix(in srgb, var(--card) 95%, transparent)", backdropFilter: "none" }}
              >
                <span className="op-num text-[11px] font-extrabold" style={{ color: "var(--acc-deep)" }}>
                  {letter}
                </span>
                <span className="op-divider flex-1" />
                <span className="op-num" style={{ fontSize: "9px", color: "var(--muted-foreground)" }}>{items.length}</span>
              </div>
              <ul role="list" className="space-y-1.5">
                {items.map((c, i) => (
                  <motion.li
                    key={c.userId}
                    role="listitem"
                    initial={reduceMotion ? false : { opacity: 0, y: 14 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={
                      reduceMotion
                        ? { duration: 0 }
                        : { type: "spring", stiffness: 440, damping: 32, delay: Math.min(i * 0.03, 0.3) }
                    }
                  >
                    <button
                      onClick={() => onOpenContact(c.userId)}
                      disabled={openingUserId === c.userId}
                      className="op-card op-press flex w-full items-center gap-3.5 p-2 text-left disabled:opacity-60"
                      style={{ borderRadius: "1.4rem" }}
                    >
                      <span className="relative shrink-0">
                        <InitialsAvatar name={c.displayName} color={c.avatarColor} size={52} />
                        {openingUserId === c.userId && (
                          <span className="absolute inset-0 flex items-center justify-center rounded-full bg-black/35">
                            <Loader2 className="h-5 w-5 animate-spin text-white" />
                          </span>
                        )}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="font-bricolage block truncate text-[14.5px] font-bold">{titleCaseName(c.displayName)}</span>
                        <span className="block truncate text-[12px] font-medium" style={{ color: "var(--acc-deep)" }}>{contactSubtitle(c)}</span>
                      </span>
                      <ChevronRight className="h-4 w-4 shrink-0" style={{ color: "var(--muted-foreground)" }} aria-hidden />
                    </button>
                  </motion.li>
                ))}
              </ul>
            </section>
          ))
        )}
      </div>
    </div>
  );
}

/* ============================== active chat overlay ============================== */

/** the doodle-field wallpaper — an inline SVG pattern of tiny school-life
    icons stroked in the theme ink at whisper opacity (light & dark aware) */
const WALL_DOODLES: { d: string[]; x: number; y: number; r?: number; s?: number }[] = [
  { d: ["M22 2 11 13", "m22 2-7 20-4-9-9-4Z"], x: 26, y: 30, r: -14, s: 1.5 },
  { d: ["M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"], x: 168, y: 24, r: 8, s: 1.45 },
  { d: ["M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"], x: 92, y: 104, r: -8, s: 1.65 },
  { d: ["M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"], x: 218, y: 92, r: 12, s: 1.3 },
  { d: ["M9 18V5l12-2v13", "M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0z"], x: 40, y: 180, r: 10, s: 1.4 },
  { d: ["M4 19.5A2.5 2.5 0 0 1 6.5 17H20", "M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"], x: 158, y: 168, r: -10, s: 1.5 },
  { d: ["M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"], x: 234, y: 240, r: 28, s: 1.4 },
  { d: ["M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0z", "M8 14s1.5 2 4 2 4-2 4-2", "M9 9h.01", "M15 9h.01"], x: 84, y: 248, r: -5, s: 1.4 },
  { d: ["M12 8v4l3 3", "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z"], x: 216, y: 286, r: 0, s: 1.35 },
  { d: ["M22 10 12 5 2 10l10 5 10-5z", "M6 12v5c0 1.7 2.7 3 6 3s6-1.3 6-3v-5"], x: 252, y: 46, r: -18, s: 1.2 },
];

function ChatWallpaper() {
  return (
    <div className="tg-wall" aria-hidden>
      <svg className="tg-wall-svg">
        <defs>
          <pattern id="tg-doodles" width="300" height="300" patternUnits="userSpaceOnUse">
            {WALL_DOODLES.map((ic, i) => (
              <g
                key={i}
                transform={`translate(${ic.x},${ic.y}) rotate(${ic.r ?? 0}) scale(${ic.s ?? 1})`}
                fill="none"
                stroke="currentColor"
                strokeWidth={1.6}
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                {ic.d.map((p) => (
                  <path key={p} d={p} />
                ))}
              </g>
            ))}
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#tg-doodles)" />
      </svg>
    </div>
  );
}

/** full-screen takeover — the one active-chat surface shared by Student,
    Teacher and Director modes. Portaled to document.body at z-80 so the
    COMBONI top bar, bottom dock, inbox headers and the Top 50 FAB can
    never peek or bleed through. */
type ActiveChatProps = {
  query: ReturnType<typeof useQuery<ThreadData>>;
  role: string | null | undefined;
  onBack: () => void;
  replyTo: ThreadMessage | null;
  onOpenActions: (m: ThreadMessage) => void;
  onSend: (text: string) => void;
  sending: boolean;
  uploadState: { name: string; kind: "photo" | "file" } | null;
  onCancelReply: () => void;
  onAttach: () => void;
  onQuickPhoto: () => void;
  onVoiceTap: () => void;
  selectionMode: boolean;
  selectedIds: string[];
  onToggleSelect: (id: string) => void;
  onEnterSelection: (seed?: ThreadMessage) => void;
  onExitSelection: () => void;
  onBatchCopy: () => void;
  onBatchForward: () => void;
  onBatchDelete: () => void;
};

function ActiveChatPortal({ open, ...props }: ActiveChatProps & { open: boolean }) {
  /* lock the page scroll underneath while the takeover is on stage */
  useEffect(() => {
    if (!open) return;
    document.documentElement.classList.add("tg-chat-open");
    return () => document.documentElement.classList.remove("tg-chat-open");
  }, [open]);

  if (typeof document === "undefined") return null;
  return createPortal(
    <AnimatePresence>
      {open && <ActiveChatSurface key="tg-active-chat" {...props} />}
    </AnimatePresence>,
    document.body,
  );
}

function ActiveChatSurface(p: ActiveChatProps) {
  const nav = useNav();
  const reduceMotion = useReducedMotion();
  const { onBack, onExitSelection, selectionMode } = p;

  const conv = p.query.data?.conversation;
  const me = p.query.data?.me ?? "";
  const messages = p.query.data?.messages ?? [];

  /* ---- header states ---- */
  const [menuOpen, setMenuOpen] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQ, setSearchQ] = useState("");
  const [hitIdx, setHitIdx] = useState(0);

  /* ---- refs ---- */
  const feedRef = useRef<HTMLDivElement>(null);
  const msgRefs = useRef(new Map<string, HTMLDivElement>());
  const firstRenderFor = useRef<string | null>(null);

  /* ---- live composer-zone height → --tg-cz-h on the overlay ----
     Keeps the bottom-anchored feed hugging the writing box through every
     state: reply strip opening/closing, upload strip, textarea growth. */
  const [composerEl, setComposerEl] = useState<HTMLDivElement | null>(null);
  const [composerH, setComposerH] = useState<number | null>(null);
  useEffect(() => {
    if (!composerEl || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => {
      setComposerH(Math.round(composerEl.getBoundingClientRect().height));
    });
    ro.observe(composerEl);
    return () => ro.disconnect();
  }, [composerEl]);

  /* ---- in-chat search ---- */
  const q = searchQ.trim().toLowerCase();
  const hits = useMemo(() => {
    if (!q) return [] as ThreadMessage[];
    return messages.filter(
      (m) => m.body?.toLowerCase().includes(q) || m.attachment?.name.toLowerCase().includes(q),
    );
  }, [messages, q]);
  const hitSet = useMemo(() => new Set(hits.map((h) => h.id)), [hits]);

  /* ---- keyboard-aware viewport (mobile keyboards shrink visualViewport) ---- */
  const [vvH, setVvH] = useState<number | null>(null);
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const onChange = () => {
      const keyboard = window.innerHeight - vv.height > 110;
      setVvH(keyboard ? vv.height : null);
      if (keyboard) {
        requestAnimationFrame(() => {
          feedRef.current?.scrollTo({ top: feedRef.current.scrollHeight });
        });
      }
    };
    vv.addEventListener("resize", onChange);
    vv.addEventListener("scroll", onChange);
    return () => {
      vv.removeEventListener("resize", onChange);
      vv.removeEventListener("scroll", onChange);
    };
  }, []);

  /* ---- keep the newest bubble visible (also on composer resize, e.g.
     a reply strip closing right after a send) ---- */
  const convId = conv?.id;
  useEffect(() => {
    if (!convId) return;
    const first = firstRenderFor.current !== convId;
    firstRenderFor.current = convId;
    feedRef.current?.scrollTo({ top: feedRef.current.scrollHeight, behavior: first ? "auto" : "smooth" });
  }, [convId, messages.length, composerH]);

  /* ---- tap a reply quote → glide to the original & flash it ---- */
  const flashTo = useCallback((id: string) => {
    const el = msgRefs.current.get(id);
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    el.classList.remove("tg-flash");
    void el.offsetWidth; // restart the animation
    el.classList.add("tg-flash");
    window.setTimeout(() => el.classList.remove("tg-flash"), 1400);
  }, []);

  function jumpHit(step: number) {
    if (!hits.length) return;
    const next = (step + hits.length) % hits.length;
    setHitIdx(next);
    flashTo(hits[next].id);
  }

  /** typing in the in-chat search bar jumps straight to the newest match */
  function onSearchType(value: string) {
    setSearchQ(value);
    setHitIdx(0);
    const needle = value.trim().toLowerCase();
    if (!needle) return;
    const first = messages.find(
      (m) => m.body?.toLowerCase().includes(needle) || m.attachment?.name.toLowerCase().includes(needle),
    );
    if (first) flashTo(first.id);
  }

  /* ---- Escape peels one layer at a time: menu → search → selection → back ---- */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (menuOpen) {
        setMenuOpen(false);
        return;
      }
      if (searchOpen) {
        setSearchOpen(false);
        setSearchQ("");
        return;
      }
      if (infoOpen) return; // the info sheet closes itself
      if (document.querySelector(".op-sheet")) return; // an open bottom sheet owns this Escape
      if (selectionMode) {
        onExitSelection();
        return;
      }
      onBack();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen, searchOpen, infoOpen, selectionMode, onBack, onExitSelection]);

  /* ---- presence: "online" when their latest message is under 2 minutes old ---- */
  const lastFromOther = useMemo(
    () => [...messages].reverse().find((m) => m.senderId !== me),
    [messages, me],
  );
  const online =
    !!lastFromOther && Date.now() - new Date(lastFromOther.sentAt).getTime() < 2 * 60 * 1000;

  const slideProps = {
    initial: reduceMotion ? false : { x: "100%" },
    animate: { x: 0 },
    exit: reduceMotion ? { x: 0 } : { x: "100%" },
    transition: reduceMotion ? { duration: 0 } : { type: "spring" as const, stiffness: 400, damping: 42 },
  };

  /* keyboard-shrunk height + live composer height for the bottom-anchored feed */
  const overlayStyle = {
    ...(vvH ? { height: vvH } : undefined),
    ...(composerH != null ? { "--tg-cz-h": `${composerH}px` } : undefined),
  } as React.CSSProperties;

  if (p.query.isLoading) {
    return (
      <motion.div
        className="tg-overlay"
        role="dialog"
        aria-modal="true"
        aria-label="Loading conversation"
        style={overlayStyle}
        {...slideProps}
      >
        <ChatWallpaper />
        <TgHeaderGhost onBack={onBack} />
        <div className="tg-feed">
          <TgFeedGhost />
        </div>
        <TgComposerGhost />
      </motion.div>
    );
  }
  if (p.query.error) {
    return (
      <motion.div
        className="tg-overlay"
        role="dialog"
        aria-modal="true"
        aria-label="Conversation unavailable"
        style={overlayStyle}
        {...slideProps}
      >
        <ChatWallpaper />
        <TgHeaderGhost onBack={onBack} />
        <div className="tg-feed">
          <div className="tg-col flex min-h-full items-center justify-center p-4">
            <ErrorState message={p.query.error.message} onRetry={() => p.query.refetch()} />
          </div>
        </div>
      </motion.div>
    );
  }
  if (!conv) return null;

  const isGroup = conv.type !== "DIRECT";
  const other = conv.participants.find((pp) => pp.userId !== me);
  const title = isGroup
    ? conv.title ?? "Conversation"
    : titleCaseName(other?.displayName ?? "Conversation");
  const isStaff =
    p.role === "TEACHER" ||
    p.role === "CLASS_TEACHER" ||
    p.role === "DIRECTOR" ||
    p.role === "ACADEMIC_ADMIN" ||
    p.role === "SUPER_ADMIN";
  const isStudent = p.role === "STUDENT";
  const attachLabel = isStudent
    ? "Attach a file or homework"
    : p.role === "TEACHER" || p.role === "CLASS_TEACHER"
      ? "Attach a file or homework review"
      : isStaff
        ? "Attach a file or circular"
        : "Attach a file";
  const selectedCount = p.selectedIds.length;
  const allSelectedOwn =
    selectedCount > 0 &&
    p.selectedIds.every((id) => messages.find((m) => m.id === id)?.senderId === me);

  function closeMenu() {
    setMenuOpen(false);
  }

  return (
    <motion.div
      className="tg-overlay"
      role="dialog"
      aria-modal="true"
      aria-label={`Conversation with ${title}`}
      {...slideProps}
      style={overlayStyle}
    >
      <ChatWallpaper />
      <div className="tg-scrim-top" aria-hidden />
      <div className="tg-scrim-bottom" aria-hidden />

      {/* ---- floating header: back · contact pill · quick actions ---- */}
      <header className="tg-head-row">
        <div className="tg-col flex items-center gap-2">
          {selectionMode ? (
            <>
              <button type="button" className="tg-pill tg-circle" onClick={onExitSelection} aria-label="Close selection">
                <X className="h-[21px] w-[21px]" strokeWidth={2.2} />
              </button>
              <p className="min-w-0 flex-1 truncate px-1 text-[15px] font-bold">
                {selectedCount} selected
              </p>
              <div className="tg-pill tg-actions">
                <button type="button" className="tg-act-btn" onClick={p.onBatchCopy} aria-label="Copy selected messages">
                  <Copy className="h-[18px] w-[18px]" strokeWidth={2} />
                </button>
                <button type="button" className="tg-act-btn" onClick={p.onBatchForward} aria-label="Forward selected messages">
                  <Forward className="h-[18px] w-[18px]" strokeWidth={2} />
                </button>
                {allSelectedOwn && (
                  <button type="button" className="tg-act-btn" onClick={p.onBatchDelete} aria-label="Delete selected messages">
                    <Trash2 className="h-[18px] w-[18px]" strokeWidth={2} style={{ color: "#e11d48" }} />
                  </button>
                )}
              </div>
            </>
          ) : searchOpen ? (
            <>
              <button
                type="button"
                className="tg-pill tg-circle"
                onClick={() => {
                  setSearchOpen(false);
                  setSearchQ("");
                }}
                aria-label="Close search"
              >
                <ArrowLeft className="h-[22px] w-[22px]" strokeWidth={2.2} />
              </button>
              <div className="tg-pill tg-searchbar">
                <label htmlFor="tg-search" className="sr-only">
                  Search in chat
                </label>
                <input
                  id="tg-search"
                  autoFocus
                  value={searchQ}
                  onChange={(e) => onSearchType(e.target.value)}
                  placeholder="Search in chat"
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      jumpHit(hitIdx + 1);
                    }
                  }}
                />
                {q && (
                  <span className="op-num shrink-0 px-1 text-[11px]" style={{ color: "var(--muted-foreground)" }}>
                    {hits.length ? `${hitIdx + 1}/${hits.length}` : "0"}
                  </span>
                )}
                <button type="button" className="tg-act-btn" onClick={() => jumpHit(hitIdx - 1)} disabled={!hits.length} aria-label="Previous match">
                  <ChevronUp className="h-[18px] w-[18px]" strokeWidth={2.2} />
                </button>
                <button type="button" className="tg-act-btn" onClick={() => jumpHit(hitIdx + 1)} disabled={!hits.length} aria-label="Next match">
                  <ChevronDown className="h-[18px] w-[18px]" strokeWidth={2.2} />
                </button>
              </div>
            </>
          ) : (
            <>
              <button type="button" className="tg-pill tg-circle" onClick={onBack} aria-label="Back to chats">
                <ArrowLeft className="h-[22px] w-[22px]" strokeWidth={2.2} />
              </button>
              <button
                type="button"
                className="tg-pill tg-contact"
                onClick={() => setInfoOpen(true)}
                aria-label={`Chat details for ${title}`}
              >
                {isGroup ? (
                  <GroupAvatar conv={conv} size={38} />
                ) : (
                  <InitialsAvatar name={title} color={other?.avatarColor} size={38} />
                )}
                <span className="min-w-0 flex-1 text-left">
                  <span className="block truncate text-[15px] font-bold leading-tight">{title}</span>
                  <span
                    className="tg-status flex items-center gap-1.5 text-[11px] leading-tight"
                    data-online={online && !isGroup ? "true" : undefined}
                    style={{ color: online && !isGroup ? "var(--acc-deep)" : "var(--muted-foreground)" }}
                  >
                    {online && !isGroup && (
                      <span className="h-1.5 w-1.5 shrink-0 rounded-full animate-pulse" style={{ background: "var(--acc)" }} aria-hidden />
                    )}
                    {isGroup ? `${conv.participants.length} members` : online ? "online" : "last seen recently"}
                  </span>
                </span>
              </button>
              <div className="tg-pill tg-actions">
                <button type="button" className="tg-act-btn" onClick={() => setSearchOpen(true)} aria-label="Search in chat">
                  <Search className="h-[19px] w-[19px]" strokeWidth={2.1} />
                </button>
                <button
                  type="button"
                  className="tg-act-btn"
                  onClick={() => setMenuOpen((v) => !v)}
                  aria-label="Chat options"
                  aria-haspopup="menu"
                  aria-expanded={menuOpen}
                >
                  <MoreVertical className="h-[19px] w-[19px]" strokeWidth={2.1} />
                </button>
              </div>
            </>
          )}
        </div>
      </header>

      {/* ---- the ⋮ overflow menu (role-aware) ---- */}
      {menuOpen && (
        <>
          <button
            type="button"
            className="absolute inset-0 z-20 cursor-default"
            onClick={closeMenu}
            tabIndex={-1}
            aria-label="Close menu"
          />
          <div className="tg-menu" role="menu">
            <button
              role="menuitem"
              onClick={() => {
                closeMenu();
                setInfoOpen(true);
              }}
            >
              <Info className="h-[17px] w-[17px]" strokeWidth={2} style={{ color: "var(--acc-deep)" }} />
              Chat info
            </button>
            <button
              role="menuitem"
              onClick={() => {
                closeMenu();
                p.onEnterSelection();
              }}
            >
              <ListChecks className="h-[17px] w-[17px]" strokeWidth={2} style={{ color: "var(--acc-deep)" }} />
              Select messages
            </button>
            {isStaff && (
              <button
                role="menuitem"
                onClick={() => {
                  closeMenu();
                  nav.navigate("announcements");
                }}
              >
                <Megaphone className="h-[17px] w-[17px]" strokeWidth={2} style={{ color: "var(--acc-deep)" }} />
                New announcement
              </button>
            )}
            {isStudent && (
              <button
                role="menuitem"
                onClick={() => {
                  closeMenu();
                  nav.navigate("top50");
                }}
              >
                <Trophy className="h-[17px] w-[17px]" strokeWidth={2} style={{ color: "var(--acc-deep)" }} />
                Top 50 students
              </button>
            )}
          </div>
        </>
      )}

      {/* ---- the scrolling feed (messages glide under the floating bars) ---- */}
      <div ref={feedRef} className="tg-feed scroll-slim" role="log" aria-live="polite" aria-label="Messages">
        <div className="tg-col tg-feed-inner">
          {messages.length === 0 ? (
            <div className="flex min-h-[60vh] flex-1 flex-col items-center justify-center gap-3 px-8 text-center">
              <span className="op-gem-lg">
                <MessageSquare className="h-6 w-6" strokeWidth={1.8} />
              </span>
              <p className="text-[13.5px] font-semibold">No messages yet</p>
              <p className="text-[12px]" style={{ color: "var(--muted-foreground)" }}>
                Say hello — it starts a conversation.
              </p>
            </div>
          ) : (
            messages.map((m, i) => {
              const own = m.senderId === me;
              const prev = messages[i - 1];
              const next = messages[i + 1];
              const newDay = !prev || !sameDay(new Date(prev.sentAt), new Date(m.sentAt));
              const runStart = newDay || !prev || prev.senderId !== m.senderId;
              const runEnd =
                !next || next.senderId !== m.senderId || !sameDay(new Date(next.sentAt), new Date(m.sentAt));
              const sender = conv.participants.find((pp) => pp.userId === m.senderId);
              return (
                <div
                  key={m.id}
                  ref={(el) => {
                    if (el) msgRefs.current.set(m.id, el);
                    else msgRefs.current.delete(m.id);
                  }}
                  className="flex flex-col"
                >
                  {newDay && (
                    <div className="flex justify-center py-2.5">
                      <span className="tg-datepill">{dayLabel(new Date(m.sentAt))}</span>
                    </div>
                  )}
                  <div
                    className={cn(
                      "flex items-center gap-2",
                      own ? "justify-end" : "justify-start",
                      newDay ? "mt-1" : runStart ? "mt-3" : "mt-[3px]",
                    )}
                  >
                    {selectionMode ? (
                      <button
                        type="button"
                        className="tg-check"
                        data-on={p.selectedIds.includes(m.id)}
                        role="checkbox"
                        aria-checked={p.selectedIds.includes(m.id)}
                        aria-label={`Select message from ${titleCaseName(sender?.displayName ?? "Member")}`}
                        onClick={() => p.onToggleSelect(m.id)}
                      >
                        <Check className="h-3.5 w-3.5" strokeWidth={3} />
                      </button>
                    ) : !own && isGroup ? (
                      <span className="mr-1.5 flex h-8 w-8 shrink-0 items-end justify-center self-end" aria-hidden>
                        {runEnd && sender && <InitialsAvatar name={sender.displayName} color={sender.avatarColor} size={30} />}
                      </span>
                    ) : null}
                    <TgBubble
                      m={m}
                      own={own}
                      runStart={runStart}
                      runEnd={runEnd}
                      isGroup={isGroup}
                      sender={sender}
                      inFlight={m.id.startsWith("optimistic-")}
                      isSel={p.selectedIds.includes(m.id)}
                      hit={searchOpen && !!q && hitSet.has(m.id)}
                      selectionMode={selectionMode}
                      onActivate={p.onOpenActions}
                      onToggle={p.onToggleSelect}
                      onJumpTo={flashTo}
                      reduceMotion={!!reduceMotion}
                    />
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* ---- the bottom composer (its live height feeds --tg-cz-h) ---- */}
      <div ref={setComposerEl} className="tg-composer-zone">
        <div className="tg-col tg-composer-stack">
          {p.replyTo && (
            <div className="tg-reply-strip">
              <span className="h-9 w-[3px] shrink-0 rounded-full" style={{ background: "var(--acc)" }} aria-hidden />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[11.5px] font-bold" style={{ color: "var(--acc-deep)" }}>
                  {titleCaseName(senderNameOf(p.query.data!, p.replyTo.senderId))}
                </p>
                <p className="truncate text-[11.5px]" style={{ color: "var(--muted-foreground)" }}>
                  {messageLabel(p.replyTo)}
                </p>
              </div>
              <button
                type="button"
                onClick={p.onCancelReply}
                className="grid h-8 w-8 shrink-0 place-items-center rounded-full transition-colors hover:bg-[color-mix(in_srgb,var(--acc)_12%,transparent)]"
                aria-label="Cancel reply"
              >
                <X className="h-4 w-4" strokeWidth={2} />
              </button>
            </div>
          )}
          {p.uploadState && (
            <div className="tg-reply-strip" aria-live="polite">
              <Loader2 className="h-4 w-4 shrink-0 animate-spin" style={{ color: "var(--acc-deep)" }} aria-label="Uploading" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[12px] font-semibold">
                  {p.uploadState.kind === "photo" ? "Sending photo" : "Sending file"}
                </p>
                <p className="op-num truncate" style={{ fontSize: "10px", color: "var(--muted-foreground)" }}>
                  {p.uploadState.name}
                </p>
              </div>
            </div>
          )}
          <TelegramComposer
            onSend={p.onSend}
            sending={p.sending}
            onAttach={p.onAttach}
            onQuickPhoto={p.onQuickPhoto}
            onVoiceTap={p.onVoiceTap}
            attachLabel={attachLabel}
            onFocus={() => {
              window.setTimeout(() => {
                feedRef.current?.scrollTo({ top: feedRef.current.scrollHeight, behavior: "smooth" });
              }, 140);
            }}
          />
        </div>
      </div>

      <ChatInfoSheet open={infoOpen} onClose={() => setInfoOpen(false)} conv={conv} me={me} online={online} />
    </motion.div>
  );
}

/* ---- one Telegram bubble: forwarded header, reply quote, cards,
      attachments, inline time + ticks, long-press / right-click actions ---- */
function TgBubble({
  m, own, runStart, runEnd, isGroup, sender, inFlight, isSel, hit, selectionMode,
  onActivate, onToggle, onJumpTo, reduceMotion,
}: {
  m: ThreadMessage;
  own: boolean;
  runStart: boolean;
  runEnd: boolean;
  isGroup: boolean;
  sender: ThreadData["conversation"]["participants"][number] | undefined;
  inFlight: boolean;
  isSel: boolean;
  hit: boolean;
  selectionMode: boolean;
  onActivate: (m: ThreadMessage) => void;
  onToggle: (id: string) => void;
  onJumpTo: (id: string) => void;
  reduceMotion: boolean;
}) {
  const pressTimer = useRef<number | null>(null);
  const swallowClick = useRef(false);

  function startPress(e: React.PointerEvent) {
    if (selectionMode || e.pointerType === "mouse") return; // desktop uses click / right-click
    pressTimer.current = window.setTimeout(() => {
      pressTimer.current = null;
      swallowClick.current = true;
      onActivate(m);
    }, 430);
  }
  function endPress() {
    if (pressTimer.current !== null) {
      window.clearTimeout(pressTimer.current);
      pressTimer.current = null;
    }
  }

  function activate() {
    if (swallowClick.current) {
      swallowClick.current = false;
      return;
    }
    if (selectionMode) onToggle(m.id);
    else onActivate(m);
  }

  return (
    <motion.div
      role={selectionMode ? "checkbox" : "button"}
      aria-checked={selectionMode ? isSel : undefined}
      aria-label={`Message from ${titleCaseName(sender?.displayName ?? "Member")}`}
      tabIndex={0}
      initial={reduceMotion ? false : { opacity: 0, y: 8, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={reduceMotion ? { duration: 0 } : { type: "spring", stiffness: 480, damping: 34 }}
      onClick={activate}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          activate();
        }
      }}
      onContextMenu={(e) => {
        e.preventDefault();
        if (!selectionMode) onActivate(m);
      }}
      onPointerDown={startPress}
      onPointerUp={endPress}
      onPointerLeave={endPress}
      onPointerCancel={endPress}
      onPointerMove={endPress}
      className={cn(
        "tg-bubble",
        own ? "tg-bubble-own" : "tg-bubble-in",
        own ? (runEnd ? "tg-tail-own" : "") : runEnd ? "tg-tail-in" : "",
        isSel && "tg-bubble-sel",
        hit && "tg-hit",
        inFlight && "opacity-80",
      )}
      style={{ maxWidth: isGroup && !own ? "78%" : "82%" }}
    >
      {runStart && !own && isGroup && (
        <p className="tg-sender" style={{ color: sender?.avatarColor ?? "var(--acc-deep)" }}>
          {titleCaseName(sender?.displayName ?? "Member")}
        </p>
      )}

      {m.forwardedFrom && (
        <p className="tg-fwd">
          <Forward className="h-3 w-3 shrink-0" aria-hidden />
          Forwarded from {titleCaseName(m.forwardedFrom.senderName)}
        </p>
      )}

      {m.parent && (
        <button
          type="button"
          className="tg-quote"
          onClick={(e) => {
            e.stopPropagation();
            onJumpTo(m.parent!.id);
          }}
          aria-label={`Jump to quoted message from ${titleCaseName(m.parent.senderName)}`}
        >
          <span className="tg-quote-bar" aria-hidden />
          <span className="min-w-0">
            <span className="tg-quote-name">{titleCaseName(m.parent.senderName)}</span>
            <span className="tg-quote-snip">{m.parent.body || "📎 Attachment"}</span>
          </span>
        </button>
      )}

      {m.contextType === "RESULT_CARD" && m.context && <ResultCard ctx={m.context} own={own} />}
      {m.contextType === "EVENT_CARD" && m.context && <EventCard ctx={m.context} own={own} />}
      {m.contextType && m.contextType !== "RESULT_CARD" && m.contextType !== "EVENT_CARD" && (
        <p
          className="op-num px-0.5"
          style={{
            fontSize: "10px",
            letterSpacing: "0.16em",
            color: own ? "rgba(255,255,255,0.8)" : "var(--acc-deep)",
            textTransform: "uppercase",
            marginBottom: 4,
          }}
        >
          {m.contextType.replace("_CARD", "").toLowerCase()}
        </p>
      )}

      {m.attachment && <AttachmentView attachment={m.attachment} own={own} />}

      {m.body ? (
        <p className="tg-text">
          {m.body}
          <TgMeta own={own} inFlight={inFlight} read={!!m.readAt} time={fmtTime(m.sentAt)} />
        </p>
      ) : (
        <div className="tg-meta-row">
          <TgMeta own={own} inFlight={inFlight} read={!!m.readAt} time={fmtTime(m.sentAt)} />
        </div>
      )}
    </motion.div>
  );
}

/** "12:10 ✓" — the meta tucked into the last line, Telegram style */
function TgMeta({ own, inFlight, read, time }: { own: boolean; inFlight: boolean; read: boolean; time: string }) {
  return (
    <span className="tg-meta-inline" aria-label={own ? `${time}, ${read ? "read" : "sent"}` : time}>
      {time}
      {own &&
        (inFlight ? (
          <Clock className="h-3 w-3" aria-hidden />
        ) : read ? (
          <CheckCheck className="h-3 w-3" style={{ color: "#b7f4dd" }} aria-hidden />
        ) : (
          <Check className="h-3 w-3" aria-hidden />
        ))}
    </span>
  );
}

/* ---- the sleek bottom composer: media · pill input · mic → send ---- */
function TelegramComposer({
  onSend, sending, onAttach, onQuickPhoto, onVoiceTap, onFocus, attachLabel,
}: {
  onSend: (text: string) => void;
  sending: boolean;
  onAttach: () => void;
  onQuickPhoto: () => void;
  onVoiceTap: () => void;
  onFocus: () => void;
  attachLabel: string;
}) {
  const [text, setText] = useState("");
  const ref = useRef<HTMLTextAreaElement>(null);
  const hasText = text.trim().length > 0;

  function resize() {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 116)}px`;
  }

  function submit() {
    const trimmed = text.trim();
    if (!trimmed || sending) return;
    onSend(trimmed);
    setText("");
    requestAnimationFrame(() => {
      if (ref.current) ref.current.style.height = "auto";
    });
  }

  return (
    <div className="tg-composer">
      <button type="button" className="tg-circle tg-media" onClick={onQuickPhoto} aria-label="Send a photo or media">
        <ImagePlus className="h-[21px] w-[21px]" strokeWidth={2} />
      </button>
      <form
        className="tg-input-pill"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <label htmlFor="tg-composer" className="sr-only">
          Write a message
        </label>
        <textarea
          id="tg-composer"
          ref={ref}
          rows={1}
          value={text}
          placeholder="Message"
          onFocus={onFocus}
          onChange={(e) => {
            setText(e.target.value);
            resize();
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              submit();
            }
          }}
        />
        <button type="button" className="tg-clip" onClick={onAttach} aria-label={attachLabel}>
          <Paperclip className="h-[19px] w-[19px]" strokeWidth={2} />
        </button>
      </form>
      <button
        type="button"
        className="tg-send"
        onClick={() => (hasText || sending ? submit() : onVoiceTap())}
        aria-label={hasText ? "Send message" : "Record a voice message"}
      >
        {sending ? (
          <Loader2 className="h-[19px] w-[19px] animate-spin" aria-label="Sending" />
        ) : hasText ? (
          <Send className="h-[19px] w-[19px]" strokeWidth={2.2} />
        ) : (
          <Mic className="h-[20px] w-[20px]" strokeWidth={2.1} />
        )}
      </button>
    </div>
  );
}

/* ---- contact / group details sheet ---- */
function ChatInfoSheet({
  open, onClose, conv, me, online,
}: {
  open: boolean;
  onClose: () => void;
  conv: ThreadData["conversation"];
  me: string;
  online: boolean;
}) {
  const isGroup = conv.type !== "DIRECT";
  const other = conv.participants.find((pp) => pp.userId !== me);
  const title = isGroup ? conv.title ?? "Group" : titleCaseName(other?.displayName ?? "Conversation");
  const subtitle = isGroup
    ? `${conv.participants.length} members${conv.subject ? ` · ${conv.subject.name}` : conv.sectionLabel ? ` · ${conv.sectionLabel}` : ""}`
    : online
      ? "online"
      : "last seen recently";

  return (
    <SheetShell open={open} onClose={onClose} label="Chat details">
      <div className="px-5 pb-6 pt-2">
        <div className="flex flex-col items-center gap-2 pb-4 text-center">
          {isGroup ? (
            <GroupAvatar conv={conv} size={76} />
          ) : (
            <InitialsAvatar name={title} color={other?.avatarColor} size={76} />
          )}
          <p className="font-bricolage mt-1 truncate text-[19px] font-extrabold leading-tight">{title}</p>
          <p className="text-[12px]" style={{ color: "var(--muted-foreground)" }}>
            {subtitle}
          </p>
        </div>
        {isGroup ? (
          <div className="overflow-hidden rounded-[1.1rem]" style={{ border: "1px solid var(--op-edge)" }}>
            {conv.participants.map((pp, i) => (
              <div
                key={pp.userId}
                className="flex items-center gap-3 px-3 py-2.5"
                style={{
                  background: "var(--card)",
                  borderBottom: i < conv.participants.length - 1 ? "1px solid var(--op-edge)" : undefined,
                }}
              >
                <InitialsAvatar name={pp.displayName} color={pp.avatarColor} size={36} />
                <div className="min-w-0 flex-1 text-left">
                  <p className="truncate text-[13.5px] font-bold">{titleCaseName(pp.displayName)}</p>
                  <p className="truncate text-[11px]" style={{ color: "var(--acc-deep)" }}>
                    {roleLabel(pp.role)}
                  </p>
                </div>
                {pp.userId === me && <span className="op-chip">You</span>}
              </div>
            ))}
          </div>
        ) : (
          other && (
            <div className="rounded-[1.1rem] px-4 py-3 text-center" style={{ background: "var(--acc-soft)" }}>
              <p className="text-[12.5px] font-semibold" style={{ color: "var(--acc-deep)" }}>
                {roleLabel(other.role)}
              </p>
            </div>
          )
        )}
      </div>
    </SheetShell>
  );
}

function roleLabel(role: string): string {
  return role
    .replace(/_/g, " ")
    .toLowerCase()
    .replace(/^./, (c) => c.toUpperCase());
}

/* ---- loading ghosts ---- */
function TgHeaderGhost({ onBack }: { onBack: () => void }) {
  return (
    <>
      <div className="tg-scrim-top" aria-hidden />
      <header className="tg-head-row">
        <div className="tg-col flex items-center gap-2">
          <button type="button" className="tg-pill tg-circle" onClick={onBack} aria-label="Back to chats">
            <ArrowLeft className="h-[22px] w-[22px]" strokeWidth={2.2} />
          </button>
          <span className="tg-pill tg-contact" aria-hidden>
            <SkeletonBlock className="h-[38px] w-[38px] rounded-full" />
            <span className="flex min-w-0 flex-1 flex-col gap-2 py-1">
              <SkeletonBlock className="h-3 w-32" />
              <SkeletonBlock className="h-2.5 w-20" />
            </span>
          </span>
          <span className="tg-pill tg-actions" aria-hidden>
            <SkeletonBlock className="h-[42px] w-[42px] rounded-full" />
            <SkeletonBlock className="h-[42px] w-[42px] rounded-full" />
          </span>
        </div>
      </header>
    </>
  );
}

function TgFeedGhost() {
  return (
    <div className="tg-col tg-feed-inner" aria-hidden>
      <div className="flex justify-center py-2.5">
        <SkeletonBlock className="h-6 w-24 rounded-full" />
      </div>
      <div className="space-y-3 pt-3">
        <SkeletonBlock className="h-10 w-44 rounded-2xl" />
        <SkeletonBlock className="ml-auto h-12 w-56 rounded-2xl" />
        <SkeletonBlock className="h-10 w-40 rounded-2xl" />
        <SkeletonBlock className="ml-auto h-14 w-60 rounded-2xl" />
        <SkeletonBlock className="h-10 w-52 rounded-2xl" />
      </div>
    </div>
  );
}

function TgComposerGhost() {
  return (
    <div className="tg-composer-zone" aria-hidden>
      <div className="tg-col tg-composer-stack">
        <div className="tg-composer">
          <span className="tg-circle tg-media">
            <ImagePlus className="h-[21px] w-[21px]" strokeWidth={2} />
          </span>
          <span className="tg-input-pill">
            <SkeletonBlock className="h-10 flex-1 rounded-full" />
          </span>
          <span className="tg-send">
            <Mic className="h-5 w-5" strokeWidth={2.1} />
          </span>
        </div>
      </div>
    </div>
  );
}

/* ---- the group avatar for class / subject threads ---- */
function GroupAvatar({ conv, size = 40 }: { conv: ThreadData["conversation"]; size?: number }) {
  if (conv.subject) {
    return (
      <div
        className="flex shrink-0 items-center justify-center rounded-[36%] text-white"
        style={{
          width: size,
          height: size,
          background: conv.subject.color,
        }}
        aria-hidden
      >
        <SubjectIcon icon={conv.subject.icon} style={{ width: size * 0.46, height: size * 0.46 }} />
      </div>
    );
  }
  return (
    <div
      className="flex shrink-0 items-center justify-center rounded-[36%] text-white"
      style={{
        width: size,
        height: size,
        background: "var(--acc)",
      }}
      aria-hidden
    >
      <Users style={{ width: size * 0.44, height: size * 0.44 }} strokeWidth={1.9} />
    </div>
  );
}

/* ============================== attachments ============================== */

function AttachmentView({ attachment, own }: { attachment: Attachment; own: boolean }) {
  const isImage = attachment.mime.startsWith("image/");
  const { url, loading } = useFileUrl(attachment.id);
  const { toast } = useToast();

  if (isImage) {
    if (loading) {
      return (
        <div className="mb-1.5 flex h-40 w-52 items-center justify-center rounded-[0.875rem]" style={{ background: own ? "rgba(255,255,255,0.22)" : "var(--acc-soft)" }}>
          <Loader2 className="h-5 w-5 animate-spin" style={{ color: own ? "#ffffff" : "var(--acc-deep)" }} aria-label="Loading photo" />
        </div>
      );
    }
    if (url) {
      return (
        <button
          type="button"
          className="mb-1.5 block"
          onClick={(e) => {
            e.stopPropagation();
            window.open(url, "_blank");
          }}
          aria-label={`Open photo ${attachment.name}`}
        >
          <img
            src={url}
            alt={attachment.name}
            className="max-h-[300px] w-auto max-w-full rounded-[0.875rem] object-cover transition-transform active:scale-[0.98]"
            style={{ boxShadow: "var(--op-e1)" }}
            draggable={false}
            onError={(e) => {
              /* a stale attachment path degrades to a quiet hidden slot
                 instead of the browser's broken-image glyph */
              e.currentTarget.style.visibility = "hidden";
            }}
          />
        </button>
      );
    }
    return (
      <div className="mb-1.5 flex items-center gap-2 rounded-[0.875rem] px-3 py-2.5 text-[12.5px]" style={{ color: own ? "rgba(255,255,255,0.85)" : "var(--muted-foreground)" }}>
        Photo unavailable
      </div>
    );
  }

  return (
    <button
      type="button"
      className="mb-1.5 flex w-full items-center gap-2.5 rounded-[0.875rem] px-2 py-2"
      style={{ background: own ? "rgba(255,255,255,0.2)" : "var(--acc-soft)" }}
      onClick={(e) => {
        e.stopPropagation();
        void downloadAttachment(attachment, () => toast({ title: "Download failed", variant: "destructive" }));
      }}
      aria-label={`Download ${attachment.name}`}
    >
      <span
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[28%]"
        style={
          own
            ? { background: "rgba(255,255,255,0.92)", color: "var(--acc-deep)" }
            : { background: "var(--acc)", color: "#fff" }
        }
      >
        <FileText className="h-[18px] w-[18px]" strokeWidth={1.9} />
      </span>
      <span className="min-w-0 flex-1 text-left">
        <span className="block truncate text-[12.5px] font-semibold" style={{ color: own ? "#ffffff" : "var(--foreground)" }}>
          {attachment.name}
        </span>
        <span className="op-num block" style={{ fontSize: "10px", color: own ? "rgba(255,255,255,0.85)" : "var(--muted-foreground)" }}>
          {fmtSize(attachment.size)}
        </span>
      </span>
      <Download className="h-4 w-4 shrink-0" style={{ color: own ? "rgba(255,255,255,0.9)" : "var(--acc-deep)" }} aria-hidden />
    </button>
  );
}

/* ============================== rich context cards ============================== */

function ResultCard({ ctx, own }: { ctx: MsgContext; own: boolean }) {
  const color = ctx.color ?? "var(--acc-deep)";
  const score = typeof ctx.score === "number" ? ctx.score : null;
  const maxScore = typeof ctx.maxScore === "number" ? ctx.maxScore : null;
  return (
    <div
      className="mb-1.5 flex items-stretch overflow-hidden rounded-[0.875rem]"
      style={
        own
          ? { background: "rgba(255,255,255,0.94)", boxShadow: "var(--op-e1)" }
          : { background: "var(--background)", border: "1px solid var(--op-edge)", boxShadow: "var(--op-e1)" }
      }
    >
      <span className="w-[3px] shrink-0" style={{ background: color }} aria-hidden />
      <div className="min-w-0 flex-1 p-2.5">
        <div className="flex items-center justify-between gap-3">
          <p className="op-num truncate uppercase" style={{ fontSize: "9px", letterSpacing: "0.16em", color }}>
            {ctx.subject ?? "Result"}
          </p>
          {ctx.date && (
            <p className="op-num shrink-0" style={{ fontSize: "9px", color: "var(--muted-foreground)" }}>
              {fmtCardDate(ctx.date)}
            </p>
          )}
        </div>
        <div className="mt-0.5 flex items-baseline justify-between gap-3">
          <p className="truncate text-[13px] font-bold" style={{ color: own ? "#1f2937" : "var(--foreground)" }}>{ctx.assessment ?? "Assessment"}</p>
          {score !== null && (
            <p className="op-num shrink-0 text-[15px] font-extrabold" style={{ color }}>
              {score}
              {maxScore !== null && (
                <span className="text-[11px] font-semibold" style={{ color: "var(--muted-foreground)" }}>
                  /{maxScore}
                </span>
              )}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

function EventCard({ ctx, own }: { ctx: MsgContext; own: boolean }) {
  return (
    <div
      className="mb-1.5 flex items-center gap-2.5 rounded-[0.875rem] p-2.5"
      style={
        own
          ? { background: "rgba(255,255,255,0.94)", boxShadow: "var(--op-e1)" }
          : { background: "var(--background)", border: "1px solid var(--op-edge)", boxShadow: "var(--op-e1)" }
      }
    >
      <span
        className="op-gem-sm"
        style={{ "--acc": "#f59e0b", "--acc-2": "#fcd34d", "--acc-deep": "#b45309" } as React.CSSProperties}
        aria-hidden
      >
        <CalendarHeart className="h-4 w-4" strokeWidth={1.8} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="op-num uppercase" style={{ fontSize: "9px", letterSpacing: "0.16em", color: "#b45309" }}>
          School event
        </p>
        <p className="truncate text-[13px] font-bold" style={{ color: own ? "#1f2937" : "var(--foreground)" }}>{ctx.title ?? "Event"}</p>
      </div>
      {(ctx.date || ctx.location) && (
        <p className="op-num flex shrink-0 items-center gap-2" style={{ fontSize: "9.5px", color: "var(--muted-foreground)" }}>
          {ctx.date && (
            <span className="flex items-center gap-1">
              <CalendarDays className="h-3 w-3" strokeWidth={1.8} />
              {fmtCardDate(ctx.date)}
            </span>
          )}
          {ctx.location && (
            <span className="hidden items-center gap-1 sm:flex">
              <MapPin className="h-3 w-3" strokeWidth={1.8} />
              {ctx.location}
            </span>
          )}
        </p>
      )}
    </div>
  );
}

/* ============================== sheets ============================== */

function ActionSheet({
  message, me, onClose, onReply, onCopy, onForward, onDelete, onSelect,
}: {
  message: ThreadMessage | null;
  me: string | undefined;
  onClose: () => void;
  onReply: (m: ThreadMessage) => void;
  onCopy: (m: ThreadMessage) => void;
  onForward: (m: ThreadMessage) => void;
  onDelete: (m: ThreadMessage) => void;
  onSelect: (m: ThreadMessage) => void;
}) {
  const own = !!message && message.senderId === me;
  const actions = [
    { key: "reply", icon: Reply, label: "Reply", danger: false, run: onReply },
    { key: "copy", icon: Copy, label: "Copy", danger: false, run: onCopy },
    { key: "forward", icon: Forward, label: "Forward", danger: false, run: onForward },
    { key: "select", icon: ListChecks, label: "Select", danger: false, run: onSelect },
    ...(own ? [{ key: "delete", icon: Trash2, label: "Delete", danger: true, run: onDelete }] : []),
  ];

  return (
    <SheetShell open={!!message} onClose={onClose} label="Message actions">
      {message && (
        <div className="pb-5 pt-1.5">
          {/* mini preview of the tapped message */}
          <div className="mx-4 mb-3 rounded-[1rem] px-3 py-2.5" style={{ background: "var(--acc-soft)" }}>
            <p className="truncate text-[11px] font-bold" style={{ color: "var(--acc-deep)" }}>
              Message actions
            </p>
            <p className="mt-0.5 line-clamp-2-x text-[13px]" style={{ color: "var(--foreground)" }}>
              {messageLabel(message)}
            </p>
          </div>
          <div className={cn("grid gap-2 px-4", actions.length === 5 ? "grid-cols-5" : "grid-cols-4")}>
            {actions.map((a) => (
              <button
                key={a.key}
                onClick={() => a.run(message)}
                className="op-press flex flex-col items-center gap-1.5 rounded-[1.1rem] py-3"
                style={{
                  background: a.danger
                    ? "color-mix(in srgb, var(--danger) 9%, var(--card))"
                    : "var(--acc-soft)",
                }}
              >
                <span
                  className="op-gem-sm"
                  style={
                    a.danger
                      ? ({ "--acc": "#f43f5e", "--acc-2": "#fda4af", "--acc-deep": "#be123c" } as React.CSSProperties)
                      : undefined
                  }
                >
                  <a.icon className="h-[17px] w-[17px]" strokeWidth={1.9} />
                </span>
                <span className="text-[10.5px] font-bold" style={{ color: a.danger ? "var(--danger)" : "var(--acc-deep)" }}>
                  {a.label}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </SheetShell>
  );
}

function ForwardSheet({
  sources, conversations, contacts, busy, onClose, onPickConversation, onPickUser,
}: {
  sources: ThreadMessage[] | null;
  conversations: Conversation[];
  contacts: Contact[];
  busy: boolean;
  onClose: () => void;
  onPickConversation: (convId: string) => void;
  onPickUser: (userId: string) => void;
}) {
  return (
    <SheetShell open={!!sources} onClose={onClose} label="Forward message">
      {sources && (
        <ForwardSheetInner
          sources={sources}
          conversations={conversations}
          contacts={contacts}
          busy={busy}
          onPickConversation={onPickConversation}
          onPickUser={onPickUser}
        />
      )}
    </SheetShell>
  );
}

/** inner list — mounted fresh on every open so the search resets itself */
function ForwardSheetInner({
  sources, conversations, contacts, busy, onPickConversation, onPickUser,
}: {
  sources: ThreadMessage[];
  conversations: Conversation[];
  contacts: Contact[];
  busy: boolean;
  onPickConversation: (convId: string) => void;
  onPickUser: (userId: string) => void;
}) {
  const [q, setQ] = useState("");

  const query = q.trim().toLowerCase();
  const convMatches = conversations.filter((c) => c.other && convTitle(c).toLowerCase().includes(query)).slice(0, 8);
  const contactMatches = contacts.filter((c) => titleCaseName(c.displayName).toLowerCase().includes(query) || contactSubtitle(c).toLowerCase().includes(query)).slice(0, 40);

  return (
    <div className="flex max-h-[68dvh] flex-col pb-4 pt-1">
      <div className="px-4 pb-2">
        <p className="font-bricolage text-[16px] font-extrabold">Forward to</p>
        <p className="mt-0.5 truncate text-[11.5px]" style={{ color: "var(--muted-foreground)" }}>
          {sources.length > 1 ? `${sources.length} messages` : messageLabel(sources[0])}
        </p>
      </div>
      <div className="px-4 pb-2">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2" style={{ color: "var(--muted-foreground)" }} aria-hidden />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search people"
            aria-label="Search forward targets"
            className="op-input"
            style={{ borderRadius: "999px", paddingLeft: "2.6rem" }}
          />
        </div>
      </div>

      <div className="scroll-slim min-h-0 flex-1 overflow-y-auto">
            {convMatches.length > 0 && (
              <>
                <p className="op-rail-sub px-4 pb-1 pt-1.5">Recent chats</p>
                <ul role="list">
                  {convMatches.map((c) => (
                    <li key={`c-${c.id}`}>
                      <button
                        onClick={() => onPickConversation(c.id)}
                        disabled={busy}
                        className="flex w-full items-center gap-3 rounded-[1rem] px-3 py-2.5 text-left transition-colors hover:bg-[color-mix(in_srgb,var(--acc)_8%,transparent)] disabled:opacity-50"
                      >
                        <InitialsAvatar name={c.other!.displayName} color={c.other!.avatarColor} size={40} />
                        <span className="min-w-0 flex-1 truncate text-[14px] font-semibold">{convTitle(c)}</span>
                        <Forward className="h-4 w-4 shrink-0" style={{ color: "var(--acc-deep)" }} aria-hidden />
                      </button>
                    </li>
                  ))}
                </ul>
              </>
            )}
            {contactMatches.length > 0 && (
              <>
                <p className="op-rail-sub px-4 pb-1 pt-2">People</p>
                <ul role="list">
                  {contactMatches.map((c) => (
                    <li key={`u-${c.userId}`}>
                      <button
                        onClick={() => onPickUser(c.userId)}
                        disabled={busy}
                        className="flex w-full items-center gap-3 rounded-[1rem] px-3 py-2.5 text-left transition-colors hover:bg-[color-mix(in_srgb,var(--acc)_8%,transparent)] disabled:opacity-50"
                      >
                        <InitialsAvatar name={c.displayName} color={c.avatarColor} size={40} />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[14px] font-semibold">{titleCaseName(c.displayName)}</span>
                          <span className="block truncate text-[11px]" style={{ color: "var(--acc-deep)" }}>{contactSubtitle(c)}</span>
                        </span>
                        <Forward className="h-4 w-4 shrink-0" style={{ color: "var(--acc-deep)" }} aria-hidden />
                      </button>
                    </li>
                  ))}
                </ul>
              </>
            )}
            {convMatches.length === 0 && contactMatches.length === 0 && (
              <p className="px-6 py-8 text-center text-[12.5px]" style={{ color: "var(--muted-foreground)" }}>
                No one matches “{q.trim()}”.
              </p>
            )}
          </div>
    </div>
  );
}

function AttachSheet({
  open, role, onClose, onPickPhoto, onPickDocument,
}: {
  open: boolean;
  role: string | null;
  onClose: () => void;
  onPickPhoto: () => void;
  onPickDocument: () => void;
}) {
  /* the document card speaks each role's language — students submit
     homework, teachers review it, leadership circulates circulars */
  const docLabel =
    role === "STUDENT"
      ? "Homework"
      : role === "TEACHER" || role === "CLASS_TEACHER"
        ? "Homework review"
        : role === "DIRECTOR" || role === "ACADEMIC_ADMIN" || role === "SUPER_ADMIN"
          ? "Circular"
          : "Document";
  const DocIcon = role === "STUDENT" ? BookOpen : FileText;
  return (
    <SheetShell open={open} onClose={onClose} label="Attach file">
      <div className="px-4 pb-5 pt-1.5">
        <p className="font-bricolage pb-2.5 text-[16px] font-extrabold">Send</p>
        <div className="grid grid-cols-2 gap-2.5">
          <button
            onClick={onPickPhoto}
            className="op-press flex flex-col items-center gap-2.5 rounded-[1.25rem] py-5"
            style={{ background: "var(--acc-soft)" }}
          >
            <span className="op-gem">
              <ImagePlus className="h-[22px] w-[22px]" strokeWidth={1.9} />
            </span>
            <span className="text-[12.5px] font-bold" style={{ color: "var(--acc-deep)" }}>
              Photo
            </span>
          </button>
          <button
            onClick={onPickDocument}
            className="op-press flex flex-col items-center gap-2.5 rounded-[1.25rem] py-5"
            style={{ background: "var(--acc-soft)" }}
          >
            <span className="op-gem">
              <DocIcon className="h-[22px] w-[22px]" strokeWidth={1.9} />
            </span>
            <span className="text-[12.5px] font-bold" style={{ color: "var(--acc-deep)" }}>
              {docLabel}
            </span>
          </button>
        </div>
        <p className="op-num pt-2.5 text-center uppercase" style={{ fontSize: "9px", letterSpacing: "0.18em", color: "var(--muted-foreground)" }}>
          UP TO 15 MB
        </p>
      </div>
    </SheetShell>
  );
}
