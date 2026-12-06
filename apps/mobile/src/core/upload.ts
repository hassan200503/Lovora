/**
 * Chat media producers.
 *
 * The web's pipeline (process → presigned PUT → server action) is
 * browser-only; native runs the same steps through `POST /api/media/attachment`
 * — one multipart round trip that stores and records the attachment with the
 * same quota, folder rules and limits. Photos get the web's geometry: a
 * 2560px full and a 480px thumbnail.
 *
 * Picking is separate from uploading so a send can be staged optimistically
 * from the local file and retried from that same file after a failed upload.
 */
import * as ImagePicker from "expo-image-picker";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { client } from "./client";

/** A photo chosen and resized locally, ready for its upload round trip. */
export type PickedPhoto = {
  fullUri: string;
  thumbUri: string;
  width: number | null;
  height: number | null;
};

/** Anything re-uploadable from local disk — the retry path for a staged send. */
export type LocalAttachment = {
  kind: "image" | "voice";
  localUri: string;
  thumbUri?: string | null;
  width?: number | null;
  height?: number | null;
  durationSec?: number | null;
};

/** RN FormData file descriptor — a local file reference the runtime streams. */
function formFile(uri: string, name: string, type: string): unknown {
  return { uri, name, type };
}

/** The web's geometry: full at 2560px, thumb at 480px. Thumbs are WebP —
 * the server's thumb paths end in `.webp` (prepareUpload allocates them) and
 * the bytes must agree with the name the signed read will serve. */
async function resized(uri: string, maxEdge: number, compress: number, format: SaveFormat): Promise<string> {
  const context = ImageManipulator.manipulate(uri);
  context.resize({ width: maxEdge });
  const image = await context.renderAsync();
  const result = await image.saveAsync({ compress, format });
  await image.release();
  return result.uri;
}

export async function pickPhoto(): Promise<PickedPhoto | null> {
  const existing = await ImagePicker.getMediaLibraryPermissionsAsync();
  const granted = existing.granted || (await ImagePicker.requestMediaLibraryPermissionsAsync()).granted;
  if (!granted) return null;

  const picked = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ["images"],
    allowsMultipleSelection: false,
    quality: 1,
    exif: false,
  });
  if (picked.canceled || picked.assets.length === 0) return null;
  const asset = picked.assets[0]!;

  const [fullUri, thumbUri] = await Promise.all([
    resized(asset.uri, 2560, 0.86, SaveFormat.JPEG),
    resized(asset.uri, 480, 0.74, SaveFormat.WEBP),
  ]);
  return { fullUri, thumbUri, width: asset.width ?? null, height: asset.height ?? null };
}

export async function uploadPhoto(photo: Pick<PickedPhoto, "fullUri" | "thumbUri" | "width" | "height">): Promise<{ id: string; width: number | null; height: number | null }> {
  const form = new FormData();
  form.set("kind", "photo");
  form.set("file", formFile(photo.fullUri, "photo.jpg", "image/jpeg") as never);
  form.set("thumb", formFile(photo.thumbUri, "thumb.webp", "image/webp") as never);
  if (photo.width !== null) form.set("width", String(photo.width));
  if (photo.height !== null) form.set("height", String(photo.height));

  const result = await client.media.uploadAttachment(form);
  return { id: result.id, width: result.width, height: result.height };
}

const MIME_BY_EXTENSION: Record<string, string> = {
  ".m4a": "audio/x-m4a",
  ".mp4": "audio/mp4",
  ".aac": "audio/aac",
  ".wav": "audio/wav",
  ".ogg": "audio/ogg",
  ".webm": "audio/webm",
};

export function mimeForRecording(uri: string): string {
  const extension = uri.slice(uri.lastIndexOf(".")).toLowerCase();
  return MIME_BY_EXTENSION[extension] ?? "audio/mp4";
}

export async function uploadVoiceNote(uri: string, durationSec: number): Promise<{ id: string; durationSec: number | null }> {
  const mime = mimeForRecording(uri);
  const form = new FormData();
  form.set("kind", "song");
  form.set("file", formFile(uri, `voice${mime === "audio/x-m4a" ? ".m4a" : ".aac"}`, mime) as never);
  form.set("durationSec", String(Math.max(1, Math.round(durationSec))));

  const result = await client.media.uploadAttachment(form);
  return { id: result.id, durationSec: result.durationSec ?? null };
}

/** One upload for a locally-held file — used by both fresh voice sends and retries. */
export async function uploadLocalFile(attachment: LocalAttachment): Promise<{ id: string }> {
  if (attachment.kind === "voice") {
    const uploaded = await uploadVoiceNote(attachment.localUri, attachment.durationSec ?? 1);
    return { id: uploaded.id };
  }
  if (!attachment.thumbUri) {
    // A manipulated local file needs no fresh thumbnail; the route accepts none.
    const form = new FormData();
    form.set("kind", "photo");
    form.set("file", formFile(attachment.localUri, "photo.jpg", "image/jpeg") as never);
    if (attachment.width !== null && attachment.width !== undefined) form.set("width", String(attachment.width));
    if (attachment.height !== null && attachment.height !== undefined) form.set("height", String(attachment.height));
    const result = await client.media.uploadAttachment(form);
    return { id: result.id };
  }
  const uploaded = await uploadPhoto({ fullUri: attachment.localUri, thumbUri: attachment.thumbUri, width: attachment.width ?? null, height: attachment.height ?? null });
  return { id: uploaded.id };
}
