/**
 * Native chat attachments (`POST /api/media/attachment`).
 *
 * One multipart round trip: the server runs the web's prepare → store →
 * record pipeline and answers with the media row id a chat send references
 * as `attachmentId`. Dimensions/duration echo what the client measured.
 */
import { z } from "zod";

export const attachmentResultSchema = z.object({
  ok: z.literal(true),
  id: z.string().min(1),
  width: z.number().nullable(),
  height: z.number().nullable(),
  durationSec: z.number().nullable(),
});
export type AttachmentResult = z.infer<typeof attachmentResultSchema>;
