/**
 * The chat state machine, framework-free and unit-tested.
 *
 * The protocol is the web's: every send carries a client-generated
 * idempotency key (`clientId`); the server folds retries into one row and
 * echoes the row back. This module folds the same way:
 *
 * - optimistic sends live in `pending` until the server acks (or fails);
 * - every sync upserts by id and drops pendings whose ack arrived, so a
 *   retried send can never appear twice;
 * - `removed` deletions win over any cached copy, now and in later syncs.
 */
import type { ChatMessage, ChatPartner, ChatSync } from "@lovora/api-client";

export type PendingStatus = "sending" | "failed";

/** A media send staged from a local file before (and after) its upload. */
export type PendingAttachment = {
  kind: "image" | "voice";
  /** Local preview before the ack; also the re-upload source on retry. */
  localUri: string;
  thumbUri: string | null;
  width: number | null;
  height: number | null;
  durationSec: number | null;
  peaks: number[];
  /** Set once the upload round trip succeeds; null while only the local file exists. */
  attachmentId: string | null;
};

export type PendingEntry = {
  clientId: string;
  body: string;
  replyToId: number | null;
  createdAt: string;
  status: PendingStatus;
  error?: string;
  attachment?: PendingAttachment;
};

export type ChatState = {
  /** Server truth, ascending by id. */
  messages: ChatMessage[];
  /** Optimistic sends, in send order, always rendered after `messages`. */
  pending: PendingEntry[];
  partner: ChatPartner | null;
  myReadUpTo: number;
  /** Ids deleted for me — deletions are sticky across syncs. */
  removed: number[];
  hasMore: boolean;
  lastServerNow: string | null;
};

export function initialChatState(): ChatState {
  return { messages: [], pending: [], partner: null, myReadUpTo: 0, removed: [], hasMore: false, lastServerNow: null };
}

/** One sync (or one ack payload) folded into state. Pure. */
export function foldSync(state: ChatState, sync: ChatSync): ChatState {
  const removedSet = new Set([...state.removed, ...sync.removed]);

  const byId = new Map<number, ChatMessage>();
  for (const message of state.messages) if (!removedSet.has(message.id)) byId.set(message.id, message);

  let pending = state.pending;
  for (const message of sync.messages) {
    // The ack for an optimistic send: drop the pending twin. If the ack
    // arrives twice (retry echo), the second fold is a no-op upsert.
    if (message.clientId) pending = pending.filter((entry) => entry.clientId !== message.clientId);
    if (!removedSet.has(message.id)) byId.set(message.id, message);
  }

  const messages = [...byId.values()].sort((a, b) => a.id - b.id);
  return {
    messages,
    pending,
    partner: sync.partner ?? state.partner,
    myReadUpTo: Math.max(state.myReadUpTo, sync.myReadUpTo),
    removed: [...removedSet],
    hasMore: sync.hasMore ?? state.hasMore,
    lastServerNow: sync.serverNow,
  };
}

export function stageSend(state: ChatState, entry: Omit<PendingEntry, "status">): ChatState {
  return { ...state, pending: [...state.pending, { ...entry, status: "sending" }] };
}

export function markSendFailed(state: ChatState, clientId: string, error: string): ChatState {
  return {
    ...state,
    pending: state.pending.map((entry) => (entry.clientId === clientId ? { ...entry, status: "failed", error } : entry)),
  };
}

/** A retry turns the failure back into an in-flight send (same clientId). */
export function retrySend(state: ChatState, clientId: string): ChatState {
  return {
    ...state,
    pending: state.pending.map((entry) => (entry.clientId === clientId ? { ...entry, status: "sending", error: undefined } : entry)),
  };
}

/** What the list renders: server truth plus the optimistic tail. */
export type RenderMessage =
  | { key: string; kind: "server"; message: ChatMessage }
  | { key: string; kind: "pending"; entry: PendingEntry; mySlug: string };

export function renderMessages(state: ChatState, mySlug: string): RenderMessage[] {
  return [
    ...state.messages.map((message): RenderMessage => ({ key: `m${message.id}`, kind: "server", message })),
    ...state.pending.map((entry): RenderMessage => ({ key: `p${entry.clientId}`, kind: "pending", entry, mySlug })),
  ];
}

export function newestId(state: ChatState): number {
  return state.messages.length ? state.messages[state.messages.length - 1].id : 0;
}

export function oldestId(state: ChatState): number {
  return state.messages.length ? state.messages[0].id : 0;
}

/** The id up to which everything is on screen (for read receipts). */
export function readUpTo(state: ChatState): number {
  return newestId(state);
}
