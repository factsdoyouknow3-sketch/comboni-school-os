"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  BookOpen, CalendarDays, CalendarHeart, Check, CheckCheck, ChevronLeft, ChevronRight, Clock,
  Copy, Download, FileText, Forward, ImagePlus, Inbox, Loader2, MapPin, MessageSquare,
  Plus, Reply, Search, Send, Trash2, Users, X, type LucideIcon,
} from "lucide-react";
import { api, getClientSessionToken, useNav } from "@/lib/store";
import { shrinkImageForUpload } from "@/lib/client-upload";
import { InitialsAvatar, SubjectIcon, titleCaseName } from "@/components/school/atoms";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import {
  Gem, Key, Pin, Plate, Scaffold, ScEmpty, ScError, ScSkeleton, ScreenHead, Well,
  type PlateShape,
} from "@/components/student/kit";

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

/* ============================== SCULPT constants ============================== */

/** gold-hardware ink — the gold plate body reads light in both themes */
const GOLD_INK = "#332406";
const GOLD_INK_SOFT = "#6a4d12";

/** asymmetric row shape rotation (module-level lookup, no mid-render minting) */
const ROW_SHAPES: PlateShape[] = ["s1", "s2", "s3", "s4"];

/* ============================== helpers ============================== */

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

/** "14:02" — compact engraved stamp */
function fmtTime(iso: string): string {
  return new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false });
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
    if (a?.mime.startsWith("image/")) return `${prefix}Photo`;
    return `${prefix}${a?.name ?? "File"}`;
  }
  if (!lm.body) return `${prefix}Attachment`;
  return prefix + lm.body;
}

/** a one-line label for a message (reply previews, forward previews, menus) */
function messageLabel(m: ThreadMessage): string {
  if (m.body) return m.body.slice(0, 120);
  if (m.attachment) return m.attachment.mime.startsWith("image/") ? "Photo" : m.attachment.name;
  return "Message";
}

function senderNameOf(data: ThreadData, senderId: string): string {
  return titleCaseName(data.conversation.participants.find((p) => p.userId === senderId)?.displayName ?? "Member");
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
        className="flex shrink-0 items-center justify-center rounded-[34%] text-white"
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
      className="flex shrink-0 items-center justify-center rounded-[34%] text-white"
      style={{
        width: size,
        height: size,
        background: "var(--sc-teal)",
      }}
      aria-hidden
    >
      <Users style={{ width: size * 0.44, height: size * 0.44 }} strokeWidth={1.9} />
    </div>
  );
}

/** the sculpted bottom sheet — a raised ivory plate with a grab rail */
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
            className="fixed inset-0 z-[60] bg-black/45"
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
            className="fixed inset-x-0 bottom-0 z-[70] mx-auto w-full max-w-[440px] px-3"
            style={{ paddingBottom: "max(14px, env(safe-area-inset-bottom))" }}
            initial={{ y: "104%" }}
            animate={{ y: 0 }}
            exit={{ y: "104%" }}
            transition={{ type: "spring", stiffness: 380, damping: 36 }}
          >
            <div className="sc-plate sc-s5 overflow-hidden p-3">
              <div className="mb-1.5 flex justify-center pt-1" aria-hidden>
                <span className="sc-sheet-grab" />
              </div>
              {children}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>,
    document.body,
  );
}

/* ============================== StudentChat ============================== */

export function StudentChat({ embedded = false }: { embedded?: boolean }) {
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
  const [forwardSource, setForwardSource] = useState<ThreadMessage | null>(null);
  const [attachSheetOpen, setAttachSheetOpen] = useState(false);
  const [uploadState, setUploadState] = useState<{ name: string; kind: "photo" | "file" } | null>(null);
  const [openingUserId, setOpeningUserId] = useState<string | null>(null);
  const [forwardBusy, setForwardBusy] = useState(false);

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
    enabled: view === "contacts" || forwardSource !== null,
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
      setSelectedId(data.id);
      setView("conversation");
      setContactSearch("");
    },
    onError: (err) => {
      toast({ title: "Could not open chat", description: err.message, variant: "destructive" });
    },
  });

  const deleteMessage = useMutation<{ ok: boolean }, Error, { messageId: string; convId: string }>({
    mutationFn: ({ messageId }) => api<{ ok: boolean }>(`/api/chat/messages/${messageId}`, { method: "DELETE" }),
    onSuccess: (_data, vars) => {
      toast({ title: "Message deleted" });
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
      file = await shrinkImageForUpload(file); // photos ≤1600px — fits the serverless body cap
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
    if (!forwardSource) return;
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
      await api(`/api/chat/conversations/${convId}/messages`, {
        method: "POST",
        body: JSON.stringify({ forwardedFromId: forwardSource.id }),
      });
      toast({ title: "Forwarded" });
      setForwardSource(null);
      qc.invalidateQueries({ queryKey: ["chat-conversations"] });
      if (convId === selectedId) qc.invalidateQueries({ queryKey: ["chat-thread", convId] });
    } catch (e) {
      toast({ title: "Could not forward", description: e instanceof Error ? e.message : "Try again.", variant: "destructive" });
    } finally {
      setForwardBusy(false);
    }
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

  /* ---------- the instrument column ---------- */

  const columnClass = embedded
    ? "flex h-[calc(100dvh-17.5rem)] min-h-[420px] flex-col lg:h-[calc(100dvh-12.5rem)]"
    : view === "conversation"
      ? "flex h-[calc(100dvh-11.5rem)] min-h-[500px] flex-col lg:h-[calc(100dvh-6.75rem)]"
      : "flex h-[calc(100dvh-19.5rem)] min-h-[440px] flex-col lg:h-[calc(100dvh-13.5rem)]";

  const stage = (
    <div className={columnClass}>
      {view === "chats" && (
        <ChatsRail
          conversations={conversations}
          filtered={filteredConversations}
          me={me}
          search={chatSearch}
          onSearch={setChatSearch}
          filter={listFilter}
          onFilter={setListFilter}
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
        <ContactsDirectory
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

      {view === "conversation" && (
        <ConversationStage
          query={threadQuery}
          onBack={() => {
            setView("chats");
            qc.invalidateQueries({ queryKey: ["chat-conversations"] });
          }}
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
        />
      )}
    </div>
  );

  return (
    <>
      {embedded ? (
        <div className="sc-acc-teal mx-auto w-full max-w-[440px] px-4 pb-3">{stage}</div>
      ) : (
        <Scaffold accent="teal" className="pb-3">
          {view === "chats" && (
            <ScreenHead
              overline="Message line"
              title="Messages"
              tone="teal"
              action={
                totalUnread > 0 ? (
                  <span
                    className="sc-pin"
                    style={{ minWidth: 22, height: 22 }}
                    role="status"
                    aria-label={`${totalUnread} unread messages`}
                  >
                    {totalUnread > 99 ? "99+" : totalUnread}
                  </span>
                ) : undefined
              }
            />
          )}
          {stage}
        </Scaffold>
      )}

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
          setForwardSource(m);
        }}
        onDelete={(m) => {
          setActionMsg(null);
          if (selectedId) deleteMessage.mutate({ messageId: m.id, convId: selectedId });
        }}
      />

      {/* ---- forward picker ---- */}
      <ForwardSheet
        source={forwardSource}
        conversations={conversations.filter((c) => c.type === "DIRECT")}
        contacts={contacts}
        busy={forwardBusy}
        onClose={() => setForwardSource(null)}
        onPickConversation={(convId) => doForward({ kind: "conversation", id: convId })}
        onPickUser={(userId) => doForward({ kind: "user", userId })}
      />

      {/* ---- photo / document picker ---- */}
      <AttachSheet
        open={attachSheetOpen}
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
    </>
  );
}

/* ============================== chats list ============================== */

function ChatsRail({
  conversations, filtered, me, search, onSearch, filter, onFilter,
  isLoading, error, onRetry, onOpenConversation, onOpenContacts,
}: {
  conversations: Conversation[];
  filtered: Conversation[];
  me: string | undefined;
  search: string;
  onSearch: (v: string) => void;
  filter: "all" | "unread" | "groups";
  onFilter: (v: "all" | "unread" | "groups") => void;
  isLoading: boolean;
  error: string | null;
  onRetry: () => void;
  onOpenConversation: (id: string) => void;
  onOpenContacts: () => void;
}) {
  const chips: { key: "all" | "unread" | "groups"; label: string; count: number }[] = [
    { key: "all", label: "All", count: conversations.length },
    { key: "unread", label: "Unread", count: conversations.filter((c) => c.unread).length },
    { key: "groups", label: "Groups", count: conversations.filter((c) => c.type !== "DIRECT").length },
  ];

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* the search well + the directory key */}
      <div className="sc-in sc-in-2 flex items-center gap-2.5 pb-3">
        <Well shape="capsule" className="relative flex min-w-0 flex-1 items-center gap-2.5 px-4" style={{ height: 44 }}>
          <Search className="h-4 w-4 shrink-0 text-[color:var(--sc-ink-faint)]" aria-hidden />
          <input
            value={search}
            onChange={(e) => onSearch(e.target.value)}
            placeholder="Search chats"
            aria-label="Search conversations"
            className="sc-focus min-w-0 flex-1 bg-transparent text-[13px] font-medium outline-none placeholder:text-[color:var(--sc-ink-faint)]"
            style={{ color: "var(--sc-ink)" }}
          />
        </Well>
        <Key
          variant="plate"
          onClick={onOpenContacts}
          aria-label="Open contacts directory"
          className="grid h-11 w-11 shrink-0 place-items-center"
          style={{ borderRadius: 15, color: "var(--sc-teal-ink)" }}
        >
          <Users className="h-[18px] w-[18px]" strokeWidth={2.1} />
        </Key>
      </div>

      {/* filter rail — recessed capsule, the active filter rises as a gold key */}
      <div className="sc-in sc-in-3 sc-well sc-capsule flex items-center gap-1 p-1.5">
        {chips.map((chip) => {
          const on = filter === chip.key;
          return (
            <button
              key={chip.key}
              onClick={() => onFilter(chip.key)}
              aria-pressed={on}
              className={cn(
                "sc-focus relative grid h-8 flex-1 place-items-center rounded-full transition-all",
                on ? "text-white dark:text-[#332406]" : "text-[color:var(--sc-ink-faint)]",
              )}
              style={on ? {
                background: "linear-gradient(180deg, var(--sc-gold-3), var(--sc-gold))",
                boxShadow: "inset 0 1px 1px rgba(255,255,255,.7), 0 2px 0 -1px var(--sc-gold-side), 0 3px 8px -2px rgba(154,115,34,.5)",
              } : undefined}
            >
              <span className="sc-data text-[10.5px] font-bold">
                {chip.label}
                {chip.count > 0 && chip.key !== "all" ? ` ${chip.count}` : ""}
              </span>
            </button>
          );
        })}
      </div>

      {/* the conversation rail — sculpted plates, rotated asymmetric shapes */}
      <div className="sc-scroll min-h-0 flex-1 overflow-y-auto pb-1 pt-3">
        {isLoading ? (
          <ChatsSkeleton />
        ) : error ? (
          <ScError message={error} onRetry={onRetry} />
        ) : filtered.length === 0 ? (
          <ScEmpty
            icon={Inbox}
            title={conversations.length === 0 ? "No chats yet" : "Nothing here"}
            hint={conversations.length === 0 ? "Find a teacher or classmate and start talking." : "Try a different search or filter."}
            action={
              conversations.length === 0 ? (
                <Key variant="gold" onClick={onOpenContacts} className="px-5 py-2.5 text-[12.5px]">
                  Find people
                </Key>
              ) : undefined
            }
          />
        ) : (
          <ul role="list" className="space-y-2.5">
            {filtered.map((c, i) => (
              <ChatRow key={c.id} c={c} i={i} me={me} onOpen={onOpenConversation} />
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

/** one conversation row — a raised plate, avatar token with gold hardware ring, engraved stamp */
function ChatRow({ c, i, me, onOpen }: {
  c: Conversation; i: number; me: string | undefined; onOpen: (id: string) => void;
}) {
  const reduce = useReducedMotion();
  const count = c.unreadCount ?? 0;
  const isGroup = c.type !== "DIRECT";
  const ringShape = c.type === "DIRECT" ? "999px" : "34%";
  return (
    <motion.li
      role="listitem"
      initial={reduce ? false : { opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={
        reduce
          ? { duration: 0 }
          : { type: "spring", stiffness: 420, damping: 30, delay: Math.min(i * 0.04, 0.3) }
      }
    >
      <button
        onClick={() => onOpen(c.id)}
        aria-label={`Open conversation with ${convTitle(c)}`}
        className="sc-press sc-focus block w-full text-left"
      >
        <Plate shape={ROW_SHAPES[i % 4]} elev="sm" className="relative flex items-center gap-3.5 p-3.5 pr-4">
          {c.unread && (
            <span
              aria-hidden
              className="absolute inset-y-3.5 left-0 w-[4px]"
              style={{ borderRadius: "0 4px 4px 0", background: "linear-gradient(180deg, var(--sc-teal-2), var(--sc-teal))" }}
            />
          )}
          <span className="relative shrink-0">
            {c.unread && (
              <span
                aria-hidden
                className="absolute -inset-[3.5px]"
                style={{
                  borderRadius: ringShape,
                  background: "linear-gradient(180deg, var(--sc-gold-3), var(--sc-gold))",
                  boxShadow: "inset 0 1px 1px rgba(255,255,255,.7), 0 3px 8px -2px rgba(154,115,34,.55)",
                }}
              />
            )}
            <ConvAvatar conv={c} size={50} />
            {count > 0 && <Pin count={count} className="absolute -right-1 -top-1" />}
          </span>
          <span className="min-w-0 flex-1">
            <span className="flex items-center gap-1.5">
              <span
                className={cn(
                  "sc-display min-w-0 flex-1 truncate text-[14.5px] leading-tight",
                  c.unread ? "text-[color:var(--sc-teal-ink)]" : "text-[color:var(--sc-ink)]",
                )}
              >
                {convTitle(c)}
              </span>
              {isGroup && (
                <span
                  className="sc-chip-in grid h-[19px] w-[19px] shrink-0 place-items-center"
                  style={{ padding: 0 }}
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
                className="sc-data shrink-0 text-[10px]"
                style={{ color: c.unread ? "var(--sc-teal-ink)" : "var(--sc-ink-faint)" }}
              >
                {c.lastMessage ? listTime(c.lastMessage.sentAt) : ""}
              </span>
            </span>
            <span
              className="mt-1 block truncate text-[12.5px] leading-snug"
              style={{ color: c.unread ? "var(--sc-ink)" : "var(--sc-ink-soft)", fontWeight: c.unread ? 600 : 500 }}
            >
              {previewText(c, me)}
            </span>
          </span>
        </Plate>
      </button>
    </motion.li>
  );
}

function ChatsSkeleton() {
  return (
    <div className="space-y-2.5" aria-hidden>
      {Array.from({ length: 7 }).map((_, i) => (
        <div key={i} className={cn("sc-plate", `sc-${ROW_SHAPES[i % 4]}`)} style={{ padding: "0.85rem" }}>
          <div className="flex items-center gap-3.5">
            <ScSkeleton className="h-[50px] w-[50px]" style={{ borderRadius: "34%" }} />
            <div className="flex-1 space-y-2">
              <ScSkeleton className="h-3.5 w-2/5" />
              <ScSkeleton className="h-3 w-4/5" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

/* ============================== contacts directory ============================== */

function ContactsDirectory({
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
  const reduce = useReducedMotion();
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="sc-in flex items-center gap-2.5 pb-3">
        <Key
          variant="plate"
          onClick={onBack}
          aria-label="Back to chats"
          className="grid h-10 w-10 shrink-0 place-items-center"
          style={{ borderRadius: 13, color: "var(--sc-teal-ink)" }}
        >
          <ChevronLeft className="h-5 w-5" strokeWidth={2.2} />
        </Key>
        <div className="min-w-0">
          <h1 className="sc-display text-[19px] leading-none text-[color:var(--sc-ink)]">Contacts</h1>
          <p className="sc-data mt-1 text-[9.5px] font-bold uppercase tracking-[0.14em] text-[color:var(--sc-ink-faint)]">
            {total} people
          </p>
        </div>
      </div>

      <div className="sc-in sc-in-2 pb-3">
        <Well shape="capsule" className="flex items-center gap-2.5 px-4" style={{ height: 44 }}>
          <Search className="h-4 w-4 shrink-0 text-[color:var(--sc-ink-faint)]" aria-hidden />
          <input
            value={search}
            onChange={(e) => onSearch(e.target.value)}
            placeholder="Search people"
            aria-label="Search contacts"
            className="sc-focus min-w-0 flex-1 bg-transparent text-[13px] font-medium outline-none placeholder:text-[color:var(--sc-ink-faint)]"
            style={{ color: "var(--sc-ink)" }}
          />
        </Well>
      </div>

      {/* the directory — token rows under sticky letter rails */}
      <div className="sc-scroll min-h-0 flex-1 overflow-y-auto pb-1">
        {groups.length === 0 ? (
          <ScEmpty icon={Search} title="No one here" hint={`No one matches “${search.trim()}”.`} />
        ) : (
          groups.map(([letter, items]) => (
            <section key={letter} aria-label={`Contacts starting with ${letter}`}>
              <div
                className="sticky top-0 z-10 flex items-center gap-2.5 px-2 py-2"
                style={{ background: "color-mix(in srgb, var(--sc-page) 90%, transparent)" }}
              >
                <span className="sc-data text-[11px] font-extrabold" style={{ color: "var(--sc-teal-ink)" }}>
                  {letter}
                </span>
                <span className="sc-engrave-line flex-1" />
                <span className="sc-data text-[9px] text-[color:var(--sc-ink-faint)]">{items.length}</span>
              </div>
              <ul role="list" className="space-y-2">
                {items.map((c, i) => (
                  <motion.li
                    key={c.userId}
                    role="listitem"
                    initial={reduce ? false : { opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={
                      reduce
                        ? { duration: 0 }
                        : { type: "spring", stiffness: 440, damping: 32, delay: Math.min(i * 0.03, 0.3) }
                    }
                  >
                    <button
                      onClick={() => onOpenContact(c.userId)}
                      disabled={openingUserId === c.userId}
                      aria-label={`Chat with ${titleCaseName(c.displayName)}`}
                      className="sc-press sc-focus block w-full text-left disabled:opacity-60"
                    >
                      <Plate shape={ROW_SHAPES[(i + 1) % 4]} elev="sm" className="flex items-center gap-3.5 p-2.5 pr-3.5">
                        <span className="relative shrink-0">
                          <InitialsAvatar name={c.displayName} color={c.avatarColor} size={46} />
                          {openingUserId === c.userId && (
                            <span className="absolute inset-0 grid place-items-center rounded-full bg-black/40">
                              <Loader2 className="h-5 w-5 animate-spin text-white" />
                            </span>
                          )}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="sc-display block truncate text-[14px] leading-tight text-[color:var(--sc-ink)]">
                            {titleCaseName(c.displayName)}
                          </span>
                          <span className="mt-0.5 block truncate text-[11.5px] font-semibold text-[color:var(--sc-teal-ink)]">
                            {contactSubtitle(c)}
                          </span>
                        </span>
                        <ChevronRight className="h-4 w-4 shrink-0 text-[color:var(--sc-ink-faint)]" strokeWidth={2.2} aria-hidden />
                      </Plate>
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

/* ============================== conversation ============================== */

function ConversationStage({
  query, onBack, replyTo, onOpenActions, onSend, sending, uploadState, onCancelReply, onAttach,
}: {
  query: ReturnType<typeof useQuery<ThreadData>>;
  onBack: () => void;
  replyTo: ThreadMessage | null;
  onOpenActions: (m: ThreadMessage) => void;
  onSend: (text: string) => void;
  sending: boolean;
  uploadState: { name: string; kind: "photo" | "file" } | null;
  onCancelReply: () => void;
  onAttach: () => void;
}) {
  if (query.isLoading) return <ThreadSkeleton />;
  if (query.error) {
    return (
      <div className="flex flex-1 items-center justify-center p-3">
        <ScError message={query.error.message} onRetry={() => query.refetch()} />
      </div>
    );
  }
  const data = query.data;
  if (!data) return null;

  return (
    <Thread
      data={data}
      onBack={onBack}
      replyTo={replyTo}
      onOpenActions={onOpenActions}
      onSend={onSend}
      sending={sending}
      uploadState={uploadState}
      onCancelReply={onCancelReply}
      onAttach={onAttach}
    />
  );
}

function Thread({
  data, onBack, replyTo, onOpenActions, onSend, sending, uploadState, onCancelReply, onAttach,
}: {
  data: ThreadData;
  onBack: () => void;
  replyTo: ThreadMessage | null;
  onOpenActions: (m: ThreadMessage) => void;
  onSend: (text: string) => void;
  sending: boolean;
  uploadState: { name: string; kind: "photo" | "file" } | null;
  onCancelReply: () => void;
  onAttach: () => void;
}) {
  const conv = data.conversation;
  const me = data.me;
  const isGroup = conv.type !== "DIRECT";
  const title = isGroup ? conv.title ?? "Conversation" : titleCaseName(conv.participants.find((p) => p.userId !== me)?.displayName ?? "Conversation");
  const other = conv.participants.find((p) => p.userId !== me);
  const messages = data.messages;
  const reduce = useReducedMotion();

  // "online now" when their latest message is under two minutes old
  const lastFromOther = [...messages].reverse().find((m) => m.senderId !== me);
  const online = !!lastFromOther && Date.now() - new Date(lastFromOther.sentAt).getTime() < 2 * 60 * 1000;

  const scrollRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const firstRenderFor = useRef<string | null>(null);

  useEffect(() => {
    const instant = firstRenderFor.current !== conv.id;
    firstRenderFor.current = conv.id;
    bottomRef.current?.scrollIntoView({ behavior: instant ? "auto" : "smooth", block: "end" });
  }, [conv.id, messages.length]);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* ---- the header bar — a flag plate, back key riding its pill head ---- */}
      <header className="sc-in sc-in-1 mb-2 shrink-0">
        <Plate shape="flag" elev="sm" className="flex items-center gap-2.5 p-1.5 pr-4">
          <Key
            variant="plate"
            onClick={onBack}
            aria-label="Back to chats"
            className="grid h-11 w-11 shrink-0 place-items-center"
            style={{ borderRadius: 999, color: "var(--sc-teal-ink)" }}
          >
            <ChevronLeft className="h-5 w-5" strokeWidth={2.2} />
          </Key>
          <span
            className="sc-emboss relative inline-flex shrink-0 items-center justify-center p-[3px]"
            style={{ borderRadius: 999, background: "color-mix(in srgb, var(--sc-teal) 14%, var(--sc-plate))" }}
            aria-hidden
          >
            {isGroup ? <GroupAvatar conv={conv} size={38} /> : <InitialsAvatar name={title} color={other?.avatarColor} size={38} />}
          </span>
          <div className="min-w-0 flex-1">
            <p className="sc-display truncate text-[15px] leading-tight text-[color:var(--sc-ink)]">{title}</p>
            {isGroup ? (
              <p className="sc-data mt-0.5 truncate text-[10px] font-bold uppercase tracking-[0.1em] text-[color:var(--sc-ink-faint)]">
                {conv.participants.length} members
              </p>
            ) : (
              <p
                className="mt-0.5 flex items-center gap-1.5 truncate text-[11px] font-semibold"
                style={{ color: online ? "var(--sc-teal-ink)" : "var(--sc-ink-faint)" }}
              >
                {online && <span className="h-1.5 w-1.5 shrink-0 animate-pulse rounded-full" style={{ background: "var(--sc-teal)" }} aria-hidden />}
                {online ? "online now" : "last seen recently"}
              </p>
            )}
          </div>
        </Plate>
      </header>

      {/* ---- the message river ---- */}
      <div
        ref={scrollRef}
        role="log"
        aria-label="Messages"
        aria-live="polite"
        className="sc-scroll relative min-h-0 flex-1 overflow-y-auto px-1.5 py-3 sm:px-3"
      >
        {messages.length === 0 ? (
          <div className="flex h-full items-center justify-center">
            <ScEmpty icon={MessageSquare} title="No messages yet" hint="Say hello — it starts a conversation." />
          </div>
        ) : (
          messages.map((m, i) => {
            const own = m.senderId === me;
            const prev = messages[i - 1];
            const next = messages[i + 1];
            const newDay = !prev || !sameDay(new Date(prev.sentAt), new Date(m.sentAt));
            const runStart = newDay || !prev || prev.senderId !== m.senderId;
            const runEnd = !next || next.senderId !== m.senderId || !sameDay(new Date(next.sentAt), new Date(m.sentAt));
            const sender = conv.participants.find((p) => p.userId === m.senderId);
            const inFlight = m.id.startsWith("optimistic-");

            return (
              <div key={m.id}>
                {newDay && (
                  <div className="my-3.5 flex justify-center">
                    <span className="sc-chip-in sc-label px-3.5 py-1.5 text-[color:var(--sc-ink-faint)]">
                      {dayLabel(new Date(m.sentAt))}
                    </span>
                  </div>
                )}
                <div className={cn("flex", own ? "justify-end" : "justify-start", newDay ? "mt-0.5" : runStart ? "mt-2" : "mt-0.5")}>
                  {/* sender avatar rail — groups only, run indentation */}
                  {!own && isGroup && (
                    <span className="mr-2.5 flex h-8 w-8 shrink-0 items-start justify-center" aria-hidden>
                      {runStart && sender && <InitialsAvatar name={sender.displayName} color={sender.avatarColor} size={32} />}
                    </span>
                  )}
                  <div
                    className={cn(
                      "flex min-w-0 flex-col",
                      isGroup && !own ? "max-w-[78%] sm:max-w-[72%]" : "max-w-[82%] sm:max-w-[76%]",
                      own ? "items-end" : "items-start",
                    )}
                  >
                    {runStart && !own && isGroup && (
                      <p className="mb-1 truncate text-[11px] font-bold" style={{ color: sender?.avatarColor ?? "var(--sc-teal-ink)" }}>
                        {titleCaseName(sender?.displayName ?? "Member")}
                      </p>
                    )}
                    {/* my messages are gold hardware plates (flat right edge — sent from here);
                        theirs are raised ivory plates */}
                    <motion.div
                      role="button"
                      tabIndex={0}
                      aria-label={`Message from ${titleCaseName(sender?.displayName ?? "Member")}`}
                      initial={reduce ? false : { opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 470, damping: 32 }}
                      onClick={() => onOpenActions(m)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          onOpenActions(m);
                        }
                      }}
                      className={cn("sc-press cursor-pointer select-text px-3.5 py-2", !own && "sc-plate", inFlight && "opacity-80")}
                      style={{
                        borderRadius: own
                          ? `18px 18px ${runEnd ? 6 : 18}px 18px`
                          : `18px 18px 18px ${runEnd ? 6 : 18}px`,
                        ...(own
                          ? {
                              background: "linear-gradient(180deg, var(--sc-gold-3) 0%, var(--sc-gold-2) 46%, var(--sc-gold) 100%)",
                              color: GOLD_INK,
                              boxShadow:
                                "inset 0 1px 1px rgba(255,255,255,.75), inset 0 -1px 0 rgba(106,77,18,.4), 0 2px 6px -2px rgba(154,115,34,.45)",
                            }
                          : { color: "var(--sc-ink)" }),
                      }}
                    >
                      {m.forwardedFrom && (
                        <div className="mb-1.5 flex items-center gap-1.5 px-0.5">
                          <Forward className="h-3 w-3 shrink-0" style={{ color: own ? GOLD_INK_SOFT : "var(--sc-teal-ink)" }} aria-hidden />
                          <p className="truncate text-[11px] font-bold" style={{ color: own ? GOLD_INK_SOFT : "var(--sc-teal-ink)" }}>
                            Forwarded from {titleCaseName(m.forwardedFrom.senderName)}
                          </p>
                        </div>
                      )}

                      {m.parent && (
                        <div
                          className="mb-1.5 flex overflow-hidden rounded-[10px]"
                          style={{ background: own ? "rgba(255,255,255,.42)" : "var(--sc-well)" }}
                        >
                          <span
                            className="w-[3px] shrink-0"
                            style={{ background: own ? "rgba(106,77,18,.85)" : "var(--sc-teal)" }}
                            aria-hidden
                          />
                          <div className="min-w-0 max-w-[220px] px-2 py-1">
                            <p className="truncate text-[11px] font-bold" style={{ color: own ? GOLD_INK_SOFT : "var(--sc-teal-ink)" }}>
                              {titleCaseName(m.parent.senderName)}
                            </p>
                            <p className="truncate text-[11px]" style={{ color: own ? "rgba(51,36,6,.78)" : "var(--sc-ink-soft)" }}>
                              {m.parent.body || (m.parent.id ? "Attachment" : "")}
                            </p>
                          </div>
                        </div>
                      )}

                      {m.contextType === "RESULT_CARD" && m.context && <ResultCard ctx={m.context} own={own} />}
                      {m.contextType === "EVENT_CARD" && m.context && <EventCard ctx={m.context} own={own} />}
                      {m.contextType && m.contextType !== "RESULT_CARD" && m.contextType !== "EVENT_CARD" && (
                        <p className="sc-label mb-1 px-0.5" style={{ color: own ? GOLD_INK_SOFT : "var(--sc-teal-ink)" }}>
                          {m.contextType.replace("_CARD", "").toLowerCase()}
                        </p>
                      )}

                      {m.attachment && <AttachmentView attachment={m.attachment} own={own} />}

                      {m.body && (
                        <p className="whitespace-pre-wrap break-words px-0.5 text-[13.5px] font-medium leading-[1.45]">{m.body}</p>
                      )}

                      <div className="mt-1 flex items-center justify-end gap-1 px-0.5">
                        <span className="sc-data text-[9.5px]" style={{ color: own ? GOLD_INK_SOFT : "var(--sc-ink-faint)" }}>
                          {fmtTime(m.sentAt)}
                        </span>
                        {own &&
                          (inFlight ? (
                            <Clock className="h-3.5 w-3.5" style={{ color: GOLD_INK_SOFT }} aria-label="Sending" />
                          ) : m.readAt ? (
                            <CheckCheck className="h-3.5 w-3.5" style={{ color: "var(--sc-teal-ink)" }} aria-label="Read" />
                          ) : (
                            <Check className="h-3.5 w-3.5" style={{ color: GOLD_INK_SOFT }} aria-label="Sent" />
                          ))}
                      </div>
                    </motion.div>
                  </div>
                </div>
              </div>
            );
          })
        )}
        <div ref={bottomRef} className="h-1" aria-hidden />
      </div>

      {/* ---- the composer — a physical bar: recessed well + gold key ---- */}
      <Composer
        replyTo={replyTo}
        replyName={replyTo ? titleCaseName(senderNameOf(data, replyTo.senderId)) : null}
        onCancelReply={onCancelReply}
        onSend={onSend}
        sending={sending}
        uploadState={uploadState}
        onAttach={onAttach}
      />
    </div>
  );
}

function GroupAvatar({ conv, size = 40 }: { conv: ThreadData["conversation"]; size?: number }) {
  if (conv.subject) {
    return (
      <div
        className="flex shrink-0 items-center justify-center rounded-[34%] text-white"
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
      className="flex shrink-0 items-center justify-center rounded-[34%] text-white"
      style={{
        width: size,
        height: size,
        background: "var(--sc-teal)",
      }}
      aria-hidden
    >
      <Users style={{ width: size * 0.44, height: size * 0.44 }} strokeWidth={1.9} />
    </div>
  );
}

function ThreadSkeleton() {
  return (
    <div className="flex flex-1 flex-col gap-2" aria-hidden>
      <ScSkeleton className="h-[62px] shrink-0" style={{ borderRadius: "999px 12px 12px 999px" }} />
      <div className="flex-1 space-y-3 px-2 py-4">
        <ScSkeleton className="mx-auto h-2.5 w-24" style={{ borderRadius: 999 }} />
        <ScSkeleton className="h-9 w-44" style={{ borderRadius: 18 }} />
        <ScSkeleton className="ml-auto h-12 w-56" style={{ borderRadius: 18 }} />
        <ScSkeleton className="h-9 w-40" style={{ borderRadius: 18 }} />
        <ScSkeleton className="ml-auto h-16 w-60" style={{ borderRadius: 18 }} />
        <ScSkeleton className="h-9 w-52" style={{ borderRadius: 18 }} />
      </div>
      <ScSkeleton className="h-[62px] shrink-0" style={{ borderRadius: 18 }} />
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
        <div
          className="mb-1.5 grid h-40 w-52 place-items-center rounded-[14px]"
          style={{ background: own ? "rgba(255,255,255,.4)" : "var(--sc-well)" }}
        >
          <Loader2 className="h-5 w-5 animate-spin" style={{ color: own ? GOLD_INK_SOFT : "var(--sc-teal-ink)" }} aria-label="Loading photo" />
        </div>
      );
    }
    if (url) {
      return (
        <button
          type="button"
          className="sc-press mb-1.5 block"
          onClick={(e) => {
            e.stopPropagation();
            window.open(url, "_blank");
          }}
          aria-label={`Open photo ${attachment.name}`}
        >
          <img
            src={url}
            alt={attachment.name}
            className="sc-drop-1 max-h-[300px] w-auto max-w-full rounded-[14px] object-cover"
            draggable={false}
          />
        </button>
      );
    }
    return (
      <div className="mb-1.5 rounded-[14px] px-3 py-2.5 text-[12px] font-semibold" style={{ color: own ? GOLD_INK_SOFT : "var(--sc-ink-faint)" }}>
        Photo unavailable
      </div>
    );
  }

  return (
    <button
      type="button"
      className="sc-press mb-1.5 flex w-full items-center gap-2.5 rounded-[12px] px-2 py-2"
      style={{ background: own ? "rgba(255,255,255,.45)" : "var(--sc-well)" }}
      onClick={(e) => {
        e.stopPropagation();
        void downloadAttachment(attachment, () => toast({ title: "Download failed", variant: "destructive" }));
      }}
      aria-label={`Download ${attachment.name}`}
    >
      <Gem icon={FileText} size="sm" style={own ? { color: GOLD_INK_SOFT } : { color: "var(--sc-teal-ink)" }} />
      <span className="min-w-0 flex-1 text-left">
        <span className="block truncate text-[12.5px] font-semibold" style={{ color: own ? GOLD_INK : "var(--sc-ink)" }}>
          {attachment.name}
        </span>
        <span className="sc-data block text-[9.5px]" style={{ color: own ? GOLD_INK_SOFT : "var(--sc-ink-faint)" }}>
          {fmtSize(attachment.size)}
        </span>
      </span>
      <Download className="h-4 w-4 shrink-0" style={{ color: own ? GOLD_INK_SOFT : "var(--sc-teal-ink)" }} aria-hidden />
    </button>
  );
}

/* ============================== rich context cards ============================== */

function ResultCard({ ctx, own }: { ctx: MsgContext; own: boolean }) {
  const color = ctx.color ?? "var(--sc-teal-ink)";
  const score = typeof ctx.score === "number" ? ctx.score : null;
  const maxScore = typeof ctx.maxScore === "number" ? ctx.maxScore : null;
  return (
    <div
      className="mb-1.5 flex items-stretch overflow-hidden rounded-[12px]"
      style={{ background: own ? "rgba(255,255,255,.9)" : "var(--sc-plate-hi)" }}
    >
      <span className="w-[3.5px] shrink-0" style={{ background: color }} aria-hidden />
      <div className="min-w-0 flex-1 p-2.5">
        <div className="flex items-center justify-between gap-3">
          <p className="sc-data truncate uppercase text-[9px] tracking-[0.14em]" style={{ color }}>
            {ctx.subject ?? "Result"}
          </p>
          {ctx.date && (
            <p className="sc-data shrink-0 text-[9px] text-[color:var(--sc-ink-faint)]">{fmtCardDate(ctx.date)}</p>
          )}
        </div>
        <div className="mt-0.5 flex items-baseline justify-between gap-3">
          <p className="truncate text-[12.5px] font-bold" style={{ color: own ? "#1f2937" : "var(--sc-ink)" }}>{ctx.assessment ?? "Assessment"}</p>
          {score !== null && (
            <p className="sc-data shrink-0 text-[14px] font-extrabold" style={{ color }}>
              {score}
              {maxScore !== null && (
                <span className="text-[10px] font-semibold text-[color:var(--sc-ink-faint)]">/{maxScore}</span>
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
      className="mb-1.5 flex items-center gap-2.5 rounded-[12px] p-2.5"
      style={{ background: own ? "rgba(255,255,255,.9)" : "var(--sc-plate-hi)", boxShadow: "inset 0 0 0 1px var(--sc-lo-soft)" }}
    >
      <Gem icon={CalendarHeart} size="sm" on style={{ ["--sc-acc" as string]: "var(--sc-gold)" }} />
      <div className="min-w-0 flex-1">
        <p className="sc-data uppercase text-[9px] tracking-[0.14em]" style={{ color: "var(--sc-gold-ink)" }}>
          School event
        </p>
        <p className="truncate text-[12.5px] font-bold" style={{ color: own ? "#1f2937" : "var(--sc-ink)" }}>{ctx.title ?? "Event"}</p>
      </div>
      {(ctx.date || ctx.location) && (
        <p className="sc-data flex shrink-0 items-center gap-2 text-[9px] text-[color:var(--sc-ink-faint)]">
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

/* ============================== composer ============================== */

function Composer({
  replyTo, replyName, onCancelReply, onSend, sending, uploadState, onAttach,
}: {
  replyTo: ThreadMessage | null;
  replyName: string | null;
  onCancelReply: () => void;
  onSend: (text: string) => void;
  sending: boolean;
  uploadState: { name: string; kind: "photo" | "file" } | null;
  onAttach: () => void;
}) {
  const [text, setText] = useState("");
  const ref = useRef<HTMLTextAreaElement>(null);
  const hasText = text.trim().length > 0;

  function resize() {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 110)}px`;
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
    <div className="mt-2 shrink-0">
      {replyTo && (
        <div
          className="mb-1.5 flex items-center gap-2.5 rounded-[14px] px-3 py-1.5"
          style={{ background: "var(--sc-well)", boxShadow: "inset 0 1px 2px var(--sc-lo), 0 1px 0 var(--sc-hi-soft)" }}
        >
          <span className="h-8 w-[3px] shrink-0 rounded-full" style={{ background: "var(--sc-teal)" }} aria-hidden />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[11px] font-bold text-[color:var(--sc-teal-ink)]">{replyName}</p>
            <p className="truncate text-[11px] text-[color:var(--sc-ink-soft)]">{messageLabel(replyTo)}</p>
          </div>
          <button
            onClick={onCancelReply}
            className="sc-press sc-focus grid h-8 w-8 shrink-0 place-items-center rounded-full"
            style={{ color: "var(--sc-ink-soft)" }}
            aria-label="Cancel reply"
          >
            <X className="h-4 w-4" strokeWidth={2.2} />
          </button>
        </div>
      )}

      {uploadState && (
        <div
          className="mb-1.5 flex items-center gap-2.5 rounded-[14px] px-3 py-1.5"
          style={{ background: "var(--sc-well)", boxShadow: "inset 0 1px 2px var(--sc-lo), 0 1px 0 var(--sc-hi-soft)" }}
        >
          <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[color:var(--sc-teal-ink)]" aria-label="Uploading" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[12px] font-semibold text-[color:var(--sc-ink)]">
              {uploadState.kind === "photo" ? "Sending photo" : "Sending file"}
            </p>
            <p className="sc-data truncate text-[9.5px] text-[color:var(--sc-ink-faint)]">{uploadState.name}</p>
          </div>
        </div>
      )}

      {/* the physical bar — attach key · recessed well input · gold send key */}
      <form
        className="sc-in sc-in-4"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <Plate shape="s1" elev="sm" className="flex items-end gap-1.5 p-1.5">
          <Key
            type="button"
            variant="plate"
            onClick={onAttach}
            className="grid h-11 w-11 shrink-0 place-items-center"
            style={{ borderRadius: 14, color: "var(--sc-teal-ink)" }}
            aria-label="Attach photo or document"
          >
            <Plus className="h-[21px] w-[21px]" strokeWidth={2.2} />
          </Key>
          <label htmlFor="chat-composer" className="sr-only">
            Write a message
          </label>
          <div className="sc-well sc-capsule flex min-w-0 flex-1 items-center">
            <textarea
              id="chat-composer"
              ref={ref}
              rows={1}
              value={text}
              placeholder="Message"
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
              className="sc-scroll w-full resize-none bg-transparent px-4 py-2.5 text-[13.5px] font-medium leading-[1.45] outline-none placeholder:text-[color:var(--sc-ink-faint)]"
              style={{ color: "var(--sc-ink)", maxHeight: 110 }}
            />
          </div>
          <Key
            type="submit"
            variant="gold"
            disabled={!hasText}
            aria-label="Send message"
            className="grid h-11 w-11 shrink-0 place-items-center disabled:cursor-not-allowed disabled:opacity-60"
            style={{
              borderRadius: 14,
              ...((hasText || sending) ? {} : { filter: "saturate(0.35)" }),
            }}
          >
            {sending ? <Loader2 className="h-[19px] w-[19px] animate-spin" /> : <Send className="h-[19px] w-[19px]" strokeWidth={2.2} />}
          </Key>
        </Plate>
      </form>
    </div>
  );
}

/* ============================== sheets ============================== */

const ACTION_DEFS: { key: string; icon: LucideIcon; label: string; danger: boolean }[] = [
  { key: "reply", icon: Reply, label: "Reply", danger: false },
  { key: "copy", icon: Copy, label: "Copy", danger: false },
  { key: "forward", icon: Forward, label: "Forward", danger: false },
  { key: "delete", icon: Trash2, label: "Delete", danger: true },
];

function ActionSheet({
  message, me, onClose, onReply, onCopy, onForward, onDelete,
}: {
  message: ThreadMessage | null;
  me: string | undefined;
  onClose: () => void;
  onReply: (m: ThreadMessage) => void;
  onCopy: (m: ThreadMessage) => void;
  onForward: (m: ThreadMessage) => void;
  onDelete: (m: ThreadMessage) => void;
}) {
  const own = !!message && message.senderId === me;
  const actions = own ? ACTION_DEFS : ACTION_DEFS.filter((a) => !a.danger);
  const handlers: Record<string, (m: ThreadMessage) => void> = {
    reply: onReply, copy: onCopy, forward: onForward, delete: onDelete,
  };

  return (
    <SheetShell open={!!message} onClose={onClose} label="Message actions">
      {message && (
        <div className="pb-2 pt-1">
          {/* mini preview of the tapped message */}
          <div className="mx-1 mb-3 rounded-[12px] px-3 py-2.5" style={{ background: "var(--sc-well)", boxShadow: "inset 0 1px 2px var(--sc-lo)" }}>
            <p className="sc-label text-[color:var(--sc-teal-ink)]">You tapped</p>
            <p className="mt-1 line-clamp-2 text-[12.5px] font-medium leading-snug text-[color:var(--sc-ink)]">
              {messageLabel(message)}
            </p>
          </div>
          <div className={cn("grid gap-2 px-1", actions.length === 4 ? "grid-cols-4" : "grid-cols-3")}>
            {actions.map((a) => {
              const Icon = a.icon;
              return (
                <button
                  key={a.key}
                  onClick={() => handlers[a.key](message)}
                  aria-label={a.label}
                  className={cn("sc-press sc-focus flex flex-col items-center gap-2 py-3.5", !a.danger && "sc-key")}
                  style={a.danger
                    ? {
                        borderRadius: 16,
                        background: "linear-gradient(180deg, var(--sc-coral-2) 0%, var(--sc-coral) 55%, var(--sc-coral-ink) 100%)",
                        color: "#fff",
                        boxShadow:
                          "inset 0 1px 1px rgba(255,255,255,.55), inset 0 -1px 0 rgba(120,20,30,.4), 0 3px 0 -1px #a02a38, 0 5px 12px -4px rgba(120,20,30,.5)",
                        textShadow: "0 1px 1px rgba(120,20,30,.35)",
                      }
                    : { borderRadius: 16, color: "var(--sc-teal-ink)" }}
                >
                  <Icon className="h-[18px] w-[18px]" strokeWidth={1.9} />
                  <span className="text-[10px] font-bold">{a.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </SheetShell>
  );
}

function ForwardSheet({
  source, conversations, contacts, busy, onClose, onPickConversation, onPickUser,
}: {
  source: ThreadMessage | null;
  conversations: Conversation[];
  contacts: Contact[];
  busy: boolean;
  onClose: () => void;
  onPickConversation: (convId: string) => void;
  onPickUser: (userId: string) => void;
}) {
  return (
    <SheetShell open={!!source} onClose={onClose} label="Forward message">
      {source && (
        <ForwardSheetInner
          source={source}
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
  source, conversations, contacts, busy, onPickConversation, onPickUser,
}: {
  source: ThreadMessage;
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
    <div className="flex max-h-[64dvh] flex-col pb-2 pt-1">
      <div className="px-3 pb-2">
        <p className="sc-display text-[15px] text-[color:var(--sc-ink)]">Forward to</p>
        <p className="mt-1 truncate text-[11px] text-[color:var(--sc-ink-soft)]">{messageLabel(source)}</p>
      </div>
      <div className="px-3 pb-2">
        <Well shape="capsule" className="flex items-center gap-2.5 px-4" style={{ height: 42 }}>
          <Search className="h-4 w-4 shrink-0 text-[color:var(--sc-ink-faint)]" aria-hidden />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search people"
            aria-label="Search forward targets"
            className="sc-focus min-w-0 flex-1 bg-transparent text-[12.5px] font-medium outline-none placeholder:text-[color:var(--sc-ink-faint)]"
            style={{ color: "var(--sc-ink)" }}
          />
        </Well>
      </div>

      <div className="sc-scroll min-h-0 flex-1 overflow-y-auto px-1">
        {convMatches.length > 0 && (
          <>
            <p className="sc-label px-3 pb-1.5 pt-1 text-[color:var(--sc-ink-faint)]">Recent chats</p>
            <ul role="list" className="space-y-1.5">
              {convMatches.map((c) => (
                <li key={`c-${c.id}`}>
                  <button
                    onClick={() => onPickConversation(c.id)}
                    disabled={busy}
                    className="sc-press sc-focus flex w-full items-center gap-3 rounded-[14px] p-1.5 text-left disabled:opacity-50"
                  >
                    <InitialsAvatar name={c.other!.displayName} color={c.other!.avatarColor} size={38} />
                    <span className="sc-display min-w-0 flex-1 truncate text-[13px] text-[color:var(--sc-ink)]">{convTitle(c)}</span>
                    <Forward className="h-4 w-4 shrink-0 text-[color:var(--sc-teal-ink)]" aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
        {contactMatches.length > 0 && (
          <>
            <p className="sc-label px-3 pb-1.5 pt-2 text-[color:var(--sc-ink-faint)]">People</p>
            <ul role="list" className="space-y-1.5">
              {contactMatches.map((c) => (
                <li key={`u-${c.userId}`}>
                  <button
                    onClick={() => onPickUser(c.userId)}
                    disabled={busy}
                    className="sc-press sc-focus flex w-full items-center gap-3 rounded-[14px] p-1.5 text-left disabled:opacity-50"
                  >
                    <InitialsAvatar name={c.displayName} color={c.avatarColor} size={38} />
                    <span className="min-w-0 flex-1">
                      <span className="sc-display block truncate text-[13px] text-[color:var(--sc-ink)]">{titleCaseName(c.displayName)}</span>
                      <span className="block truncate text-[10.5px] font-semibold text-[color:var(--sc-teal-ink)]">{contactSubtitle(c)}</span>
                    </span>
                    <Forward className="h-4 w-4 shrink-0 text-[color:var(--sc-teal-ink)]" aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
        {convMatches.length === 0 && contactMatches.length === 0 && (
          <p className="px-6 py-8 text-center text-[12px] font-medium text-[color:var(--sc-ink-soft)]">
            No one matches “{q.trim()}”.
          </p>
        )}
      </div>
    </div>
  );
}

function AttachSheet({
  open, onClose, onPickPhoto, onPickDocument,
}: {
  open: boolean;
  onClose: () => void;
  onPickPhoto: () => void;
  onPickDocument: () => void;
}) {
  return (
    <SheetShell open={open} onClose={onClose} label="Attach file">
      <div className="px-2 pb-4 pt-1">
        <p className="sc-display px-1 pb-3 text-[15px] text-[color:var(--sc-ink)]">Send</p>
        <div className="grid grid-cols-2 gap-2.5">
          <button
            onClick={onPickPhoto}
            aria-label="Send a photo"
            className="sc-key sc-focus flex flex-col items-center gap-2.5 py-5"
            style={{ borderRadius: 16 }}
          >
            <Gem icon={ImagePlus} size="md" on style={{ ["--sc-acc" as string]: "var(--sc-teal)" }} />
            <span className="text-[12px] font-bold text-[color:var(--sc-ink)]">Photo</span>
          </button>
          <button
            onClick={onPickDocument}
            aria-label="Send a document"
            className="sc-key sc-focus flex flex-col items-center gap-2.5 py-5"
            style={{ borderRadius: 16 }}
          >
            <Gem icon={FileText} size="md" on style={{ ["--sc-acc" as string]: "var(--sc-violet)" }} />
            <span className="text-[12px] font-bold text-[color:var(--sc-ink)]">Document</span>
          </button>
        </div>
        <p className="sc-label pt-3 text-center text-[color:var(--sc-ink-faint)]">Up to 15 MB</p>
      </div>
    </SheetShell>
  );
}
