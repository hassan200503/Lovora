/**
 * Call shapes shared by the web API, the web UI and the native app.
 *
 * This file is the moved-and-shared version of the former
 * `apps/web/src/lib/calls/types.ts`; the web re-exports it from the old path
 * so existing imports keep working. Safe to import from any runtime.
 */

export type CallStatus = "calling" | "ringing" | "active" | "ended" | "missed" | "declined" | "cancelled" | "busy" | "failed";

export type CallView = {
  id: string;
  kind: "audio" | "video";
  status: CallStatus;
  /** My side of it. */
  role: "caller" | "callee";
  partnerSlug: string;
  createdAt: string;
  answeredAt: string | null;
  endedAt: string | null;
  endedBy: string | null;
};

export type CallSignal = { id: number; kind: "offer" | "answer" | "ice" | "restart"; payload: string };

export type CallSync = { serverNow: string; call: CallView; signals: CallSignal[] };

export const isLive = (s: CallStatus) => s === "calling" || s === "ringing" || s === "active";

/**
 * The action a client posts to `POST /api/call`. The route's zod schema is the
 * enforcer; this type documents the contract for non-web clients.
 */
export type CallAction =
  | { action: "start"; kind: "audio" | "video" }
  | { action: "ringing"; id: string }
  | { action: "accept"; id: string }
  | { action: "decline"; id: string; token?: string }
  | { action: "end"; id: string }
  | { action: "missed"; id: string }
  | { action: "failed"; id: string; reason?: string }
  | { action: "signal"; id: string; kind: "offer" | "answer" | "ice" | "restart"; payload: string };
