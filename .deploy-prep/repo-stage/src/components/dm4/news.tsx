"use client";

import { useMemo, useState, type Dispatch, type SetStateAction } from "react";
import { useId } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Check, Images, Loader2, Newspaper, Pencil, Plus, Star, Trash2, Upload, X,
} from "lucide-react";
import { api } from "@/lib/store";
import { useToast } from "@/hooks/use-toast";
import {
  fmtDate, fmtNum, TAvatar, TBtn, TCard, TChip, TConfirm, TDialog, TEmpty, TErr,
  TGem, TField, TIconBtn, TSkel, TScreen, TTabs,
} from "./kit";

/* ============================================================
   DM4 NEWS — the publishing desk. Stories and albums, real
   uploads, feature toggles. Everything lands in the school
   feed and gallery the moment it is saved.
   ============================================================ */

type Article = {
  id: string; title: string; excerpt: string; body: string; category: string;
  coverPhoto: string; photos: string[]; featured: boolean;
  author: string; avatarColor: string | null; publishedAt: string;
};
type Album = {
  id: string; title: string; description: string; category: string;
  coverPhoto: string; photos: string[]; featured: boolean; eventDate: string | null; createdAt: string;
};
type NewsResp = { articles: Article[] };
type GalleryResp = { albums: Album[] };

const NEWS_CATS = ["ACHIEVEMENT", "FAITH", "SPORT", "ACADEMIC", "COMMUNITY", "ADMISSIONS"];
const GALLERY_CATS = ["SPORTS", "ACADEMIC", "FAITH", "TRIPS", "AWARDS", "GRADUATION", "CLUBS", "CAMPUS"];
const catLabel = (c: string): string => c[0] + c.slice(1).toLowerCase();

export function Dm4News({ compose }: { compose?: number }) {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [tab, setTab] = useState<"stories" | "albums">("stories");
  const [composeOpen, setComposeOpen] = useState(!!compose);
  const [editArticle, setEditArticle] = useState<Article | null>(null);
  const [preview, setPreview] = useState<Article | null>(null);
  const [delArticle, setDelArticle] = useState<Article | null>(null);
  const [albumOpen, setAlbumOpen] = useState(false);
  const [editAlbum, setEditAlbum] = useState<Album | null>(null);
  const [delAlbum, setDelAlbum] = useState<Album | null>(null);

  const newsQ = useQuery<NewsResp>({
    queryKey: ["dm4-news"],
    queryFn: () => api<NewsResp>("/api/dm/news"),
    staleTime: 15_000,
  });
  const galleryQ = useQuery<GalleryResp>({
    queryKey: ["dm4-gallery"],
    queryFn: () => api<GalleryResp>("/api/dm/gallery"),
    staleTime: 15_000,
  });

  const patchArticle = useMutation({
    mutationFn: (v: Record<string, unknown>) => api("/api/dm/news", { method: "PATCH", body: JSON.stringify(v) }),
    onSuccess: (_d, v) => {
      qc.invalidateQueries({ queryKey: ["dm4-news"] });
      toast({ title: v.featured ? "Story featured" : "Story unfeatured" });
    },
    onError: (e) => toast({ title: "Update failed", description: (e as Error).message, variant: "destructive" }),
  });
  const patchAlbum = useMutation({
    mutationFn: (v: Record<string, unknown>) => api("/api/dm/gallery", { method: "PATCH", body: JSON.stringify(v) }),
    onSuccess: (_d, v) => {
      qc.invalidateQueries({ queryKey: ["dm4-gallery"] });
      toast({ title: v.featured ? "Album featured" : "Album unfeatured" });
    },
    onError: (e) => toast({ title: "Update failed", description: (e as Error).message, variant: "destructive" }),
  });
  const deleteArticle = useMutation({
    mutationFn: (id: string) => api(`/api/dm/news?id=${encodeURIComponent(id)}`, { method: "DELETE" }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["dm4-news"] });
      setDelArticle(null);
      toast({ title: "Story deleted" });
    },
    onError: (e) => toast({ title: "Delete failed", description: (e as Error).message, variant: "destructive" }),
  });
  const deleteAlbum = useMutation({
    mutationFn: (id: string) => api(`/api/dm/gallery?id=${encodeURIComponent(id)}`, { method: "DELETE" }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["dm4-gallery"] });
      setDelAlbum(null);
      toast({ title: "Album deleted" });
    },
    onError: (e) => toast({ title: "Delete failed", description: (e as Error).message, variant: "destructive" }),
  });

  /* featured first, then freshest */
  const stories = useMemo(() =>
    [...(newsQ.data?.articles ?? [])].sort((a, b) =>
      Number(b.featured) - Number(a.featured) || b.publishedAt.localeCompare(a.publishedAt)),
    [newsQ.data]);
  const albums = useMemo(() =>
    [...(galleryQ.data?.albums ?? [])].sort((a, b) =>
      Number(b.featured) - Number(a.featured) || b.createdAt.localeCompare(a.createdAt)),
    [galleryQ.data]);
  const featuredCount = stories.filter((a) => a.featured).length + albums.filter((a) => a.featured).length;

  return (
    <TScreen zone="rose" overline="Director Mode · Communications" title="News & Gallery" icon={Images}
      sub={newsQ.data && galleryQ.data ? `${stories.length} stories · ${albums.length} albums` : undefined}
      pills={
        <>
          {featuredCount > 0 && <TChip tone="warn" dot>{featuredCount} featured</TChip>}
          <TBtn size="sm" icon={Plus} onClick={() => setComposeOpen(true)}>New story</TBtn>
        </>
      }
    >
      {/* ---------- compose keys ---------- */}
      <div className="grid gap-3 sm:grid-cols-2 mt-4">
        <button type="button" className="tcard tcard--lift tkeycard p-4 flex items-center gap-3" onClick={() => setComposeOpen(true)} aria-label="Write a story">
          <span className="tgem"><Newspaper className="h-[16px] w-[16px]" strokeWidth={2.1} /></span>
          <span className="min-w-0 flex-1 text-left">
            <span className="block font-[800] font-bricolage text-[13px] leading-tight">A school story</span>
            <span className="block text-[10.5px] font-[600] text-[var(--tv-ink-3)]">short writing · the first photo is the cover</span>
          </span>
          <Plus className="h-4 w-4 text-[var(--z)]" strokeWidth={2.4} />
        </button>
        <button type="button" className="tcard tcard--lift tkeycard p-4 flex items-center gap-3" onClick={() => setAlbumOpen(true)} aria-label="Create an album">
          <span className="tgem"><Images className="h-[16px] w-[16px]" strokeWidth={2.1} /></span>
          <span className="min-w-0 flex-1 text-left">
            <span className="block font-[800] font-bricolage text-[13px] leading-tight">A photo album</span>
            <span className="block text-[10.5px] font-[600] text-[var(--tv-ink-3)]">event photographs · campus life</span>
          </span>
          <Plus className="h-4 w-4 text-[var(--z)]" strokeWidth={2.4} />
        </button>
      </div>

      <div className="mt-4">
        <TTabs ariaLabel="Publishing desks"
          items={[
            { key: "stories", label: "Stories", icon: Newspaper, count: stories.length },
            { key: "albums", label: "Albums", icon: Images, count: albums.length },
          ]}
          value={tab} onChange={setTab} />
      </div>

      {/* ================= STORIES ================= */}
      {tab === "stories" && (
        <div className="grid gap-3 sm:grid-cols-2 mt-4">
          {newsQ.isLoading && Array.from({ length: 4 }).map((_, i) => <TSkel key={i} h={244} />)}
          {newsQ.isError && (
            <div className="sm:col-span-2"><TErr msg={(newsQ.error as Error).message} retry={() => newsQ.refetch()} /></div>
          )}
          {!newsQ.isLoading && !newsQ.isError && stories.length === 0 && (
            <div className="sm:col-span-2">
              <TCard className="p-4">
                <TEmpty icon={Newspaper} cap="No stories yet" sub="The first story takes under a minute."
                  action={<TBtn size="sm" icon={Plus} onClick={() => setComposeOpen(true)}>Write a story</TBtn>} />
              </TCard>
            </div>
          )}
          {stories.map((a) => (
            <TCard key={a.id} className="overflow-hidden flex flex-col">
              {a.coverPhoto ? (
                <img src={a.coverPhoto} alt="" className="h-36 w-full object-cover" />
              ) : (
                <div className="h-36 w-full grid place-items-center" style={{ background: "var(--z-soft)" }}>
                  <TGem icon={Newspaper} soft />
                </div>
              )}
              <div className="p-4 flex flex-col gap-2 flex-1">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <TChip tone="zone">{catLabel(a.category)}</TChip>
                  {a.featured && <TChip tone="warn" dot>featured</TChip>}
                  <span className="flex-1" />
                  <span className="tv-num text-[10px] text-[var(--tv-ink-3)]">{fmtDate(a.publishedAt)}</span>
                </div>
                <p className="font-[800] font-bricolage text-[15px] leading-tight line-clamp-2" title={a.title}>{a.title}</p>
                <p className="text-[11.5px] font-[500] text-[var(--tv-ink-2)] line-clamp-2">{a.excerpt}</p>
                <div className="mt-auto flex items-center gap-1.5 pt-1">
                  <TAvatar name={a.author} color={a.avatarColor} size="sm" />
                  <span className="tv-num text-[10px] text-[var(--tv-ink-3)] truncate">{a.author} · {a.photos.length} {a.photos.length === 1 ? "photo" : "photos"}</span>
                  <span className="flex-1" />
                  <TBtn size="sm" variant="ghost" onClick={() => setPreview(a)}>Preview</TBtn>
                  <TIconBtn icon={Pencil} title="Edit story" onClick={() => setEditArticle(a)} />
                  <TIconBtn icon={Star} title={a.featured ? "Unfeature story" : "Feature story"}
                    onClick={() => patchArticle.mutate({ id: a.id, featured: !a.featured })} />
                  <TIconBtn icon={Trash2} title="Delete story" danger onClick={() => setDelArticle(a)} />
                </div>
              </div>
            </TCard>
          ))}
        </div>
      )}

      {/* ================= ALBUMS ================= */}
      {tab === "albums" && (
        <div className="grid gap-3 sm:grid-cols-2 mt-4">
          {galleryQ.isLoading && Array.from({ length: 4 }).map((_, i) => <TSkel key={i} h={228} />)}
          {galleryQ.isError && (
            <div className="sm:col-span-2"><TErr msg={(galleryQ.error as Error).message} retry={() => galleryQ.refetch()} /></div>
          )}
          {!galleryQ.isLoading && !galleryQ.isError && albums.length === 0 && (
            <div className="sm:col-span-2">
              <TCard className="p-4">
                <TEmpty icon={Images} cap="No albums yet" sub="Build the first album from event photos."
                  action={<TBtn size="sm" icon={Plus} onClick={() => setAlbumOpen(true)}>Create album</TBtn>} />
              </TCard>
            </div>
          )}
          {albums.map((al) => (
            <TCard key={al.id} className="overflow-hidden flex flex-col">
              {al.coverPhoto ? (
                <img src={al.coverPhoto} alt="" className="h-28 w-full object-cover" />
              ) : (
                <div className="h-28 w-full grid place-items-center" style={{ background: "var(--z-soft)" }}>
                  <TGem icon={Images} soft />
                </div>
              )}
              <div className="p-4 pt-3 flex flex-col gap-2 flex-1">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <TChip tone="zone">{catLabel(al.category)}</TChip>
                  {al.featured && <TChip tone="warn" dot>featured</TChip>}
                  <span className="flex-1" />
                  <TChip tone="mute">{fmtNum(al.photos.length)} {al.photos.length === 1 ? "photo" : "photos"}</TChip>
                </div>
                <p className="font-[800] font-bricolage text-[14px] truncate" title={al.title}>{al.title}</p>
                {al.description && <p className="text-[11.5px] font-[500] text-[var(--tv-ink-2)] line-clamp-1">{al.description}</p>}
                <p className="tv-num text-[10px] text-[var(--tv-ink-3)]">
                  {al.eventDate ? `event ${fmtDate(al.eventDate)} · ` : ""}added {fmtDate(al.createdAt)}
                </p>
                <div className="mt-auto flex items-center gap-1.5 pt-1">
                  <span className="flex-1" />
                  <TIconBtn icon={Star} title={al.featured ? "Unfeature album" : "Feature album"}
                    onClick={() => patchAlbum.mutate({ id: al.id, featured: !al.featured })} />
                  <TIconBtn icon={Pencil} title="Edit album" onClick={() => setEditAlbum(al)} />
                  <TIconBtn icon={Trash2} title="Delete album" danger onClick={() => setDelAlbum(al)} />
                </div>
              </div>
            </TCard>
          ))}
        </div>
      )}

      {/* ---------- preview ---------- */}
      <TDialog open={!!preview} onOpenChange={(v) => !v && setPreview(null)} icon={Newspaper} zone="rose" size="lg"
        title={preview?.title ?? ""} sub={preview ? `${catLabel(preview.category)} · ${fmtDate(preview.publishedAt)}` : undefined}>
        {preview && (
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-2">
              <TAvatar name={preview.author} color={preview.avatarColor} size="sm" />
              <span className="tv-num text-[10.5px] text-[var(--tv-ink-3)]">{preview.author}</span>
              <span className="flex-1" />
              <TChip tone="zone">{catLabel(preview.category)}</TChip>
            </div>
            {preview.coverPhoto && (
              <img src={preview.coverPhoto} alt="" className="h-44 w-full rounded-[18px] object-cover" />
            )}
            <p className="text-[13.5px] font-[600] leading-relaxed text-[var(--tv-ink-2)]">{preview.body}</p>
            {preview.photos.length > 1 && (
              <div className="grid grid-cols-3 gap-2">
                {preview.photos.slice(1).map((p, i) => (
                  <img key={i} src={p} alt="" className="h-20 w-full rounded-[12px] object-cover" />
                ))}
              </div>
            )}
          </div>
        )}
      </TDialog>

      {/* ---------- compose / edit story ---------- */}
      <StoryDialog open={composeOpen || !!editArticle} article={editArticle}
        onOpenChange={(v) => { setComposeOpen(v); if (!v) setEditArticle(null); }}
        onDone={() => qc.invalidateQueries({ queryKey: ["dm4-news"] })} />

      {/* ---------- album create / edit ---------- */}
      <AlbumDialog open={albumOpen || !!editAlbum} album={editAlbum}
        onOpenChange={(v) => { setAlbumOpen(v); if (!v) setEditAlbum(null); }}
        onDone={() => qc.invalidateQueries({ queryKey: ["dm4-gallery"] })} />

      {/* ---------- deletes ---------- */}
      <TConfirm open={!!delArticle} onOpenChange={(v) => !v && setDelArticle(null)} danger
        icon={Trash2} title="Delete this story?"
        body={`"${delArticle?.title ?? ""}" leaves the school feed permanently.`}
        confirmLabel="Delete story" busy={deleteArticle.isPending}
        onConfirm={() => delArticle && deleteArticle.mutate(delArticle.id)} />
      <TConfirm open={!!delAlbum} onOpenChange={(v) => !v && setDelAlbum(null)} danger
        icon={Trash2} title="Delete this album?"
        body={`"${delAlbum?.title ?? ""}" and its ${delAlbum?.photos.length ?? 0} ${delAlbum?.photos.length === 1 ? "photo" : "photos"} leave the gallery.`}
        confirmLabel="Delete album" busy={deleteAlbum.isPending}
        onConfirm={() => delAlbum && deleteAlbum.mutate(delAlbum.id)} />
    </TScreen>
  );
}

/* ================= photo uploader ================= */
function usePhotoUpload(initial: string[] | undefined, max: number) {
  const { toast } = useToast();
  const [photos, setPhotos] = useState<{ url: string; uploading: boolean }[]>(
    () => (initial ?? []).map((url) => ({ url, uploading: false })),
  );

  async function onFiles(files: FileList | null) {
    if (!files?.length) return;
    const room = Math.max(0, max - photos.length);
    for (const file of Array.from(files).slice(0, room)) {
      setPhotos((p) => [...p, { url: "", uploading: true }]);
      try {
        const fd = new FormData();
        fd.append("file", file);
        const res = await fetch("/api/uploads", { method: "POST", body: fd });
        if (!res.ok) {
          const data = await res.json().catch(() => ({}) as { error?: string });
          throw new Error(data.error ?? "Upload failed");
        }
        const asset = await res.json() as { id: string };
        const url = `/api/files/${asset.id}`;
        setPhotos((p) => {
          const i = p.findIndex((x) => x.uploading);
          if (i < 0) return [...p, { url, uploading: false }];
          const next = [...p];
          next[i] = { url, uploading: false };
          return next;
        });
      } catch (e) {
        setPhotos((p) => {
          const i = p.findIndex((x) => x.uploading);
          return i < 0 ? p : p.filter((_, idx) => idx !== i);
        });
        toast({ title: "Upload failed", description: (e as Error).message, variant: "destructive" });
      }
    }
  }

  return { photos, setPhotos, onFiles };
}

function PhotoStrip({ photos, setPhotos, onFiles, max = 5 }: {
  photos: { url: string; uploading: boolean }[];
  setPhotos: Dispatch<SetStateAction<{ url: string; uploading: boolean }[]>>;
  onFiles: (files: FileList | null) => void;
  max?: number;
}) {
  const inputId = useId();
  const done = photos.filter((p) => !p.uploading && p.url);
  const uploading = photos.filter((p) => p.uploading).length;
  return (
    <div>
      <div className="flex flex-wrap gap-2">
        {done.map((p, i) => (
          <div key={p.url + i} className="relative">
            <img src={p.url} alt="" className="h-16 w-16 rounded-[14px] object-cover" />
            {i === 0 && (
              <span className="absolute left-1 top-1 tchip tchip--zone !h-[18px] !px-1.5 !text-[8.5px]">cover</span>
            )}
            <button type="button" className="absolute -right-1.5 -top-1.5 grid h-5 w-5 place-items-center rounded-full bg-rose-600 text-white"
              onClick={() => setPhotos(photos.filter((x) => x.url !== p.url))} aria-label="Remove photo">
              <X className="h-3 w-3" strokeWidth={2.8} />
            </button>
          </div>
        ))}
        {uploading > 0 && Array.from({ length: uploading }).map((_, i) => (
          <div key={`up${i}`} className="grid h-16 w-16 place-items-center rounded-[14px]" style={{ background: "var(--z-soft)" }}>
            <Loader2 className="h-4 w-4 animate-spin text-[var(--z)]" strokeWidth={2.4} />
          </div>
        ))}
        {done.length + uploading < max && (
          <button type="button" className="grid h-16 w-16 place-items-center rounded-[14px] border-2 border-dashed transition-colors hover:border-[var(--z)]"
            style={{ borderColor: "color-mix(in srgb, var(--tv-ink) 22%, transparent)" }}
            onClick={() => document.getElementById(inputId)?.click()} aria-label="Upload photo">
            <Upload className="h-4 w-4 text-[var(--tv-ink-3)]" strokeWidth={2.2} />
          </button>
        )}
      </div>
      <input id={inputId} type="file" accept="image/*" multiple className="hidden"
        onChange={(e) => { onFiles(e.target.files); e.currentTarget.value = ""; }} />
    </div>
  );
}

/* ================= story compose / edit ================= */
function StoryDialog({ open, article, onOpenChange, onDone }: {
  open: boolean; article: Article | null; onOpenChange: (v: boolean) => void; onDone: () => void;
}) {
  return (
    <TDialog open={open} onOpenChange={onOpenChange} icon={Newspaper} zone="rose" size="lg"
      title={article ? "Edit story" : "Write a story"} sub={article ? article.id : "the school feed"}>
      {open && (
        <StoryForm key={article?.id ?? "new"} article={article} onClose={() => onOpenChange(false)} onDone={onDone} />
      )}
    </TDialog>
  );
}

function StoryForm({ article, onClose, onDone }: {
  article: Article | null; onClose: () => void; onDone: () => void;
}) {
  const { toast } = useToast();
  const editing = !!article;
  const [title, setTitle] = useState(article?.title ?? "");
  const [excerpt, setExcerpt] = useState(article?.excerpt ?? "");
  const [category, setCategory] = useState(article?.category ?? "COMMUNITY");
  const [body, setBody] = useState(article?.body ?? "");
  const [featured, setFeatured] = useState(article?.featured ?? false);
  const up = usePhotoUpload(article?.photos, 5);

  const save = useMutation({
    mutationFn: async () => {
      const urls = up.photos.filter((p) => !p.uploading && p.url).map((p) => p.url);
      if (editing && article) {
        return api("/api/dm/news", {
          method: "PATCH",
          body: JSON.stringify({ id: article.id, title, excerpt, body, category, featured, photos: urls, coverPhoto: urls[0] ?? "" }),
        });
      }
      return api("/api/admin/news", {
        method: "POST",
        body: JSON.stringify({ title, excerpt: excerpt || body.slice(0, 120), body, category, coverPhoto: urls[0] ?? "", photos: urls, featured }),
      });
    },
    onSuccess: () => {
      toast({ title: editing ? "Story saved" : "Story published", description: editing ? undefined : "Live in the school feed." });
      onDone();
      onClose();
    },
    onError: (e) => toast({ title: editing ? "Save failed" : "Publish failed", description: (e as Error).message, variant: "destructive" }),
  });

  const done = up.photos.filter((p) => !p.uploading && p.url).length;
  const uploading = up.photos.some((p) => p.uploading);
  const canSave = title.trim().length >= 3 && body.trim().length >= 10 && !uploading && (editing || done > 0);

  return (
    <div className="flex flex-col gap-3">
      <TField label="Title" value={title} onChange={setTitle} placeholder="A moment worth sharing" hint={`${title.length}/60`} />
      <div className="grid grid-cols-2 gap-3 items-end">
        <TField label="Category" type="select" value={category} onChange={setCategory}
          options={NEWS_CATS.map((c) => ({ value: c, label: catLabel(c) }))} />
        <label className="flex items-center gap-2.5 px-3.5 rounded-[12px] cursor-pointer select-none"
          style={{ background: "var(--z-soft)", minHeight: 38 }}>
          <input type="checkbox" checked={featured} onChange={(e) => setFeatured(e.target.checked)}
            className="h-4 w-4" style={{ accentColor: "var(--z)" }} />
          <span className="text-[12px] font-[700]">Feature this story</span>
        </label>
      </div>
      <TField label="Excerpt (optional)" value={excerpt} onChange={setExcerpt} placeholder="One-line teaser for the card" hint={`${excerpt.length}/140`} />
      <TField label="Body" type="textarea" rows={4} value={body} onChange={setBody} placeholder="Short, warm, specific — one idea." hint={`${body.length}/140`} />
      <div>
        <p className="tfield-label">Photographs — the first is the cover ({done}/5)</p>
        <PhotoStrip photos={up.photos} setPhotos={up.setPhotos} onFiles={up.onFiles} max={5} />
        {!editing && <p className="text-[10.5px] font-[600] text-[var(--tv-ink-3)] mt-1">A new story needs its cover photo.</p>}
      </div>
      <div className="flex justify-end gap-2">
        <TBtn variant="ghost" onClick={onClose}>Cancel</TBtn>
        <TBtn icon={Check} busy={save.isPending} disabled={!canSave} onClick={() => save.mutate()}>
          {editing ? "Save" : "Publish"}
        </TBtn>
      </div>
    </div>
  );
}

/* ================= album create / edit ================= */
function AlbumDialog({ open, album, onOpenChange, onDone }: {
  open: boolean; album: Album | null; onOpenChange: (v: boolean) => void; onDone: () => void;
}) {
  return (
    <TDialog open={open} onOpenChange={onOpenChange} icon={Images} zone="rose" size="lg"
      title={album ? "Edit album" : "Create an album"} sub={album ? album.id : "the school gallery"}>
      {open && (
        <AlbumForm key={album?.id ?? "new"} album={album} onClose={() => onOpenChange(false)} onDone={onDone} />
      )}
    </TDialog>
  );
}

function AlbumForm({ album, onClose, onDone }: {
  album: Album | null; onClose: () => void; onDone: () => void;
}) {
  const { toast } = useToast();
  const editing = !!album;
  const [title, setTitle] = useState(album?.title ?? "");
  const [description, setDescription] = useState(album?.description ?? "");
  const [category, setCategory] = useState(album?.category ?? "CAMPUS");
  const [eventDate, setEventDate] = useState("");
  const up = usePhotoUpload(undefined, 12);

  const save = useMutation({
    mutationFn: async () => {
      if (editing && album) {
        return api("/api/dm/gallery", {
          method: "PATCH",
          body: JSON.stringify({ id: album.id, title, description, category }),
        });
      }
      const urls = up.photos.filter((p) => !p.uploading && p.url).map((p) => p.url);
      return api("/api/admin/gallery", {
        method: "POST",
        body: JSON.stringify({ title, description, category, coverPhoto: urls[0] ?? "", photos: urls, eventDate: eventDate || undefined }),
      });
    },
    onSuccess: () => {
      toast({
        title: editing ? "Album saved" : "Album published",
        description: editing ? undefined : "Photographs are live in the gallery.",
      });
      onDone();
      onClose();
    },
    onError: (e) => toast({ title: editing ? "Save failed" : "Could not create album", description: (e as Error).message, variant: "destructive" }),
  });

  const done = up.photos.filter((p) => !p.uploading && p.url).length;
  const uploading = up.photos.some((p) => p.uploading);
  const canSave = editing
    ? title.trim().length >= 3
    : title.trim().length >= 3 && done > 0 && !uploading;

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-3">
        <TField label="Title" value={title} onChange={setTitle} placeholder="Sports Day 2027" />
        <TField label="Category" type="select" value={category} onChange={setCategory}
          options={GALLERY_CATS.map((c) => ({ value: c, label: catLabel(c) }))} />
      </div>
      <TField label="Description" value={description} onChange={setDescription} placeholder="One line about the event" />
      {!editing && (
        <>
          <TField label="Event date (optional)" type="date" value={eventDate} onChange={setEventDate} className="w-[190px]" />
          <div>
            <p className="tfield-label">Photographs ({done})</p>
            <PhotoStrip photos={up.photos} setPhotos={up.setPhotos} onFiles={up.onFiles} max={12} />
            <p className="text-[10.5px] font-[600] text-[var(--tv-ink-3)] mt-1">An album needs at least one photograph.</p>
          </div>
        </>
      )}
      <div className="flex justify-end gap-2">
        <TBtn variant="ghost" onClick={onClose}>Cancel</TBtn>
        <TBtn icon={Check} busy={save.isPending} disabled={!canSave} onClick={() => save.mutate()}>
          {editing ? "Save" : "Create album"}
        </TBtn>
      </div>
    </div>
  );
}
