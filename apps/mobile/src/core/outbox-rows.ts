/**
 * The outbox's row format, framework-free and unit-tested.
 *
 * The queue itself (src/core/outbox.ts) needs react-native; the shape and
 * the (de)serialization don't, and they carry the invariants: peaks the
 * server would refuse never leave the device, and a corrupted waveform row
 * still sends.
 */
export type OutboxEntry = {
  clientId: string;
  body: string;
  attachmentId: string | null;
  peaks: number[];
  createdAt: string;
};

/** Pure: the columns a send becomes. */
export function serializeEntry(entry: OutboxEntry): { body: string; attachmentId: string | null; peaks: string } {
  return { body: entry.body, attachmentId: entry.attachmentId, peaks: JSON.stringify(entry.peaks) };
}

/** Pure: a row → a send, refusing peaks the wire would reject. */
export function parseEntry(row: {
  client_id: string;
  body: string;
  attachment_id: string | null;
  peaks: string;
  created_at: string;
}): OutboxEntry {
  let peaks: number[] = [];
  try {
    const parsed = JSON.parse(row.peaks) as unknown;
    if (Array.isArray(parsed)) peaks = parsed.filter((p): p is number => typeof p === "number" && p >= 0 && p <= 1);
  } catch {
    // A corrupted waveform still sends; only the bars are lost.
  }
  return {
    clientId: row.client_id,
    body: row.body,
    attachmentId: row.attachment_id,
    peaks,
    createdAt: row.created_at,
  };
}
