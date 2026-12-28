import { mkdir, writeFile } from "fs/promises";
import path from "path";
import { db } from "@/lib/db";
import { requireRole, ApiError, ok, route } from "@/lib/api";
import { uploadDir, uploadAssetPath } from "@/lib/upload-dir";
import { parseFile, safeFileName, MAX_UPLOAD_BYTES, MAX_TEXT_CHARS } from "@/lib/ai/file-parse";

/**
 * MENTOR file attachment — the paperclip in the teacher AI cockpit.
 *
 * POST /api/teacher-ai/upload  (multipart, field `file`, ≤ 15 MB)
 *   → { upload: { id, kind, charCount, note } }
 *
 * The response contract is exactly what ai-chat.tsx reads from the
 * attach flow — j.upload.id / .kind / .charCount / .note (plus `j.error`
 * on failure). `id` is the TeacherUpload id the chat endpoint later
 * receives in `uploadIds`.
 *
 * Storage follows the POST /api/uploads pattern: FileAsset row first (the
 * cuid id names the file on disk), bytes into the writable upload dir
 * (upload-dir.ts), then the TeacherUpload row carrying the parsed text
 * that the agent uses as context.
 */
/* Document OCR (vision model) can take tens of seconds — use the full cap. */
export const maxDuration = 60;

export const POST = route(async (req: Request) => {
  const user = await requireRole("TEACHER", "CLASS_TEACHER");

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    throw new ApiError(400, "Expected multipart form data");
  }
  const file = form.get("file");
  if (!(file instanceof File)) throw new ApiError(400, "No file provided (field must be named `file`)");
  if (file.size === 0) throw new ApiError(400, "The file is empty");
  if (file.size > MAX_UPLOAD_BYTES) throw new ApiError(413, "Files must be 15 MB or smaller");

  const safeName = safeFileName(file.name);
  const bytes = Buffer.from(await file.arrayBuffer());
  const ext = path.extname(safeName).slice(0, 12); // includes the dot

  await mkdir(uploadDir(), { recursive: true });

  // create the row first so the cuid id names the file on disk
  const asset = await db.fileAsset.create({
    data: {
      name: safeName,
      mime: file.type || "application/octet-stream",
      size: bytes.length,
      path: "", // filled below — the row id defines the filename
      uploadedById: user.id,
    },
  });
  const relPath = path.join("uploads", `${asset.id}${ext}`);
  await writeFile(uploadAssetPath(relPath), bytes);
  await db.fileAsset.update({ where: { id: asset.id }, data: { path: relPath } });

  // extract the text via the shared AI ingestion pipeline (pdf/docx/text/vision)
  const parsed = await parseFile(safeName, asset.mime, bytes);
  const text = parsed.text.slice(0, MAX_TEXT_CHARS);

  const upload = await db.teacherUpload.create({
    data: {
      assetId: asset.id,
      userId: user.id,
      fileName: safeName,
      kind: parsed.kind,
      parsedText: text,
      charCount: text.length,
    },
  });

  return ok({ upload: { id: upload.id, kind: parsed.kind, charCount: text.length, note: parsed.note ?? null } });
});
