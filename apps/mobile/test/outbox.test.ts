import { describe, expect, it } from "vitest";
import { parseEntry, serializeEntry, type OutboxEntry } from "../src/core/outbox-rows";

const entry: OutboxEntry = {
  clientId: "c-123",
  body: "thinking of you",
  attachmentId: null,
  peaks: [0.1, 0.9, 0.5],
  createdAt: "2025-01-01T00:00:00.000Z",
};

describe("outbox rows", () => {
  function rowOf(entry: OutboxEntry) {
    const serialized = serializeEntry(entry);
    return { client_id: entry.clientId, body: serialized.body, attachment_id: serialized.attachmentId, peaks: serialized.peaks, created_at: entry.createdAt };
  }

  it("round-trips a send through its row", () => {
    expect(parseEntry(rowOf(entry))).toEqual(entry);
  });

  it("carries an attachment id and empty peaks", () => {
    const withMedia: OutboxEntry = { ...entry, body: "", attachmentId: "att-9", peaks: [] };
    expect(parseEntry(rowOf(withMedia))).toEqual(withMedia);
  });

  it("refuses peaks the wire would reject", () => {
    const row = { client_id: "c-1", body: "x", attachment_id: null, peaks: "[0.5, 7, -1, \"loud\", 0.2]", created_at: "t" };
    expect(parseEntry(row).peaks).toEqual([0.5, 0.2]);
  });

  it("sends anyway when the waveform row is corrupted", () => {
    const row = { client_id: "c-1", body: "x", attachment_id: null, peaks: "{not json", created_at: "t" };
    expect(parseEntry(row)).toEqual({ clientId: "c-1", body: "x", attachmentId: null, peaks: [], createdAt: "t" });
  });
});
