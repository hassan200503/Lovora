/**
 * The durable outbox — sends the network refused, kept on disk until the
 * server acks them.
 *
 * A message typed offline is still a message the couple said. The outbox
 * holds { clientId, body, attachmentId, peaks } in SQLite so an app kill
 * never loses it; the chat screen flushes on focus and after each successful
 * delivery. The server folds replays by clientId, so a flushed send and a
 * retried send can race safely — one row wins, both paths drop.
 *
 * The store degrades to memory when SQLite is unavailable (web debugging,
 * tests): the worst case is a queued send lost to an app kill, never a crash.
 */
import { Platform } from "react-native";
import { openDatabaseAsync, type SQLiteDatabase } from "expo-sqlite";
import { parseEntry, serializeEntry, type OutboxEntry } from "./outbox-rows";

export type { OutboxEntry } from "./outbox-rows";
export { parseEntry, serializeEntry } from "./outbox-rows";

interface OutboxBackend {
  enqueue(entry: OutboxEntry): Promise<void>;
  list(): Promise<OutboxEntry[]>;
  remove(clientId: string): Promise<void>;
}

const memoryBackend: OutboxBackend = (() => {
  const entries = new Map<string, OutboxEntry>();
  return {
    async enqueue(entry) {
      entries.set(entry.clientId, entry);
    },
    async list() {
      return [...entries.values()].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    },
    async remove(clientId) {
      entries.delete(clientId);
    },
  };
})();

let dbPromise: Promise<SQLiteDatabase | null> | null = null;

function openDb(): Promise<SQLiteDatabase | null> {
  if (Platform.OS === "web") return Promise.resolve(null);
  dbPromise ??= (async () => {
    try {
      const db = await openDatabaseAsync("lovora.db");
      await db.execAsync(`
        CREATE TABLE IF NOT EXISTS outbox (
          client_id TEXT PRIMARY KEY NOT NULL,
          body TEXT NOT NULL,
          attachment_id TEXT,
          peaks TEXT NOT NULL DEFAULT '[]',
          created_at TEXT NOT NULL
        )
      `);
      return db;
    } catch {
      return null;
    }
  })();
  return dbPromise;
}

const nativeBackend: OutboxBackend = {
  async enqueue(entry) {
    const db = await openDb();
    if (!db) return memoryBackend.enqueue(entry);
    const serialized = serializeEntry(entry);
    await db.runAsync(
      "INSERT OR REPLACE INTO outbox (client_id, body, attachment_id, peaks, created_at) VALUES (?, ?, ?, ?, ?)",
      [entry.clientId, serialized.body, serialized.attachmentId, serialized.peaks, entry.createdAt],
    );
  },
  async list() {
    const db = await openDb();
    if (!db) return memoryBackend.list();
    const rows = await db.getAllAsync<{ client_id: string; body: string; attachment_id: string | null; peaks: string; created_at: string }>(
      "SELECT client_id, body, attachment_id, peaks, created_at FROM outbox ORDER BY created_at ASC",
    );
    return rows.map(parseEntry);
  },
  async remove(clientId) {
    const db = await openDb();
    if (!db) return memoryBackend.remove(clientId);
    await db.runAsync("DELETE FROM outbox WHERE client_id = ?", [clientId]);
  },
};

function backend(): OutboxBackend {
  return Platform.OS === "web" ? memoryBackend : nativeBackend;
}

/** Queue a send the network refused. */
export function enqueueSend(entry: OutboxEntry): Promise<void> {
  return backend().enqueue(entry).catch(() => {});
}

/** Every queued send, oldest first — the order they were typed in. */
export async function queuedSends(): Promise<OutboxEntry[]> {
  try {
    return await backend().list();
  } catch {
    return [];
  }
}

/** The server acked (or folded) this send; its outbox copy is done. */
export function dropSend(clientId: string): Promise<void> {
  return backend().remove(clientId).catch(() => {});
}
