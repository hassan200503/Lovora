import path from "node:path";
import { writeFile } from "node:fs/promises";
import { NextResponse, type NextRequest } from "next/server";
import { prepareUpload, saveUploaded } from "@/lib/actions/media";
import { getCtx } from "@/lib/context";
import { LOCAL_ROOT, ensureLocalDir } from "@/lib/media/storage";

const noStore = { "Cache-Control": "no-store" };

function intOrNull(value: FormDataEntryValue | null): number | null {
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : null;
}

function numOrNull(value: FormDataEntryValue | null): number | null {
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

/**
 * Stores one object in the couple's folder — Vercel Blob in production (a
 * server-side put; the browser-only presigned flow can't run on native), the
 * dev local store otherwise.
 */
async function store(mode: "blob" | "local", p: string, data: ArrayBuffer, contentType: string): Promise<boolean> {
  if (mode === "local") {
    await ensureLocalDir(p);
    await writeFile(path.join(LOCAL_ROOT, p), Buffer.from(data));
    return true;
  }
  try {
    const { put } = await import("@vercel/blob");
    await put(p, data, { access: "private", contentType, addRandomSuffix: false, allowOverwrite: false });
    return true;
  } catch {
    return false;
  }
}

/**
 * Native chat attachments in one round trip.
 *
 * The web uploads through two server actions plus a browser-only presigned
 * Blob PUT; native can do neither, so this route runs the identical pipeline
 * — `prepareUpload` (type, size cap, couple folder, quota) → store →
 * `saveUploaded` (inspect, quota re-check, media row with origin "chat") —
 * and returns the media id a chat send references as `attachmentId`.
 * Only signed-in members, only photos and voice notes, same limits.
 */
export async function POST(req: NextRequest) {
  const ctx = await getCtx();
  if (!ctx) return NextResponse.json({ ok: false, error: "Sign in first" }, { status: 401, headers: noStore });

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ ok: false, error: "Send the attachment as form data." }, { status: 400, headers: noStore });
  }

  const kind = String(form.get("kind") ?? "");
  const file = form.get("file");
  const thumb = form.get("thumb");
  if (!(file instanceof File) || file.size === 0) {
    return NextResponse.json({ ok: false, error: "That attachment was empty." }, { status: 400, headers: noStore });
  }
  if (kind !== "photo" && kind !== "song") {
    return NextResponse.json({ ok: false, error: "Chat accepts photos and voice notes." }, { status: 400, headers: noStore });
  }

  const mime = file.type || String(form.get("mime") ?? "");
  const width = intOrNull(form.get("width"));
  const height = intOrNull(form.get("height"));
  const durationSec = numOrNull(form.get("durationSec"));

  const thumbBytes = thumb instanceof File && thumb.size > 0 ? await thumb.arrayBuffer() : null;
  const prep = await prepareUpload(kind, mime, file.size + (thumbBytes?.byteLength ?? 0), "chat");
  if (!prep.ok) return NextResponse.json({ ok: false, error: prep.error }, { status: 400, headers: noStore });

  const bytes = await file.arrayBuffer();
  const stored = await store(prep.mode, prep.path, bytes, mime);
  if (!stored) return NextResponse.json({ ok: false, error: "Storage refused the upload. Try again." }, { status: 502, headers: noStore });

  let thumbPath: string | null = null;
  if (prep.thumbPath && thumbBytes) {
    const thumbStored = await store(prep.mode, prep.thumbPath, thumbBytes, thumb instanceof File ? thumb.type || "image/webp" : "image/webp");
    if (thumbStored) thumbPath = prep.thumbPath;
  }
  const saved = await saveUploaded({
    kind,
    origin: "chat",
    path: prep.path,
    thumbPath,
    mime,
    width: kind === "photo" ? width : null,
    height: kind === "photo" ? height : null,
    durationSec: kind === "song" ? durationSec : null,
  });
  if (!saved.ok || !saved.id) {
    return NextResponse.json({ ok: false, error: saved.error ?? "Couldn't save that attachment." }, { status: 400, headers: noStore });
  }

  return NextResponse.json(
    { ok: true, id: saved.id, width: width ?? null, height: height ?? null, durationSec: durationSec ?? null },
    { headers: noStore },
  );
}
