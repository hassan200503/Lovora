/**
 * The Lovora API client.
 *
 * One factory, typed per concern. Every method maps 1:1 to a route the web
 * app already ships, with the transport contract (idempotency, timeouts,
 * retries) applied uniformly. The client owns no storage and no state: the
 * host app injects `getToken` and decides where tokens live.
 */
import type { z } from "zod";
import { LovoraApiError, LovoraContractError } from "./error";
import { Transport, type TransportOptions } from "./transport";
import {
  answerBodySchema,
  deviceRegistrationSchema,
  deviceRemovalSchema,
  homeViewSchema,
  nativeAuthBodySchema,
  nativeAuthResultSchema,
  attachmentResultSchema,
  type AnswerBody,
  type AttachmentResult,
  type CallAction,
  type CallSync,
  type ChatAction,
  type ChatActionResult,
  type ChatSync,
  type DeviceRegistration,
  type DeviceRemoval,
  type GalleryItemDetail,
  type GalleryPage,
  type GalleryStats,
  type HomeView,
  type NativeAuthBody,
  type NativeAuthResult,
  type PulseBeat,
  type PulseResponse,
  type RoomAction,
  type RoomPayload,
} from "./wire";

export type { TransportOptions };
export { Transport } from "./transport";

export type LovoraClientOptions = TransportOptions;

export class LovoraClient {
  private readonly transport: Transport;

  constructor(options: LovoraClientOptions) {
    this.transport = new Transport(options);
  }

  /** The base URL this client talks to (no trailing slash). */
  get baseUrl(): string {
    return this.transport.base;
  }

  // ─── Auth ─────────────────────────────────────────────────────────────────

  readonly auth = {
    /** Sign in with email + password. Returns the token the app must store. */
    signIn: (input: { email: string; password: string }): Promise<NativeAuthResult> =>
      this.authCall({ mode: "password", email: input.email, password: input.password }),
    /** Exchange a still-valid token for a fresh one (sliding session window). */
    refresh: (): Promise<NativeAuthResult> => this.authCall({ mode: "refresh" }),
  };

  private async authCall(body: NativeAuthBody): Promise<NativeAuthResult> {
    const parsed = nativeAuthBodySchema.safeParse(body);
    if (!parsed.success) throw new LovoraContractError("The sign-in request didn't match the contract", { cause: parsed.error });
    const raw = await this.transport.request<unknown>("/api/auth/native", {
      method: "POST",
      // Never retry: authenticate() counts attempts, and a replayed login
      // would burn the rate-limit allowance.
      body: parsed.data,
      idempotent: false,
      allowUnauthorized: body.mode === "refresh",
    });
    const result = nativeAuthResultSchema.safeParse(raw);
    if (!result.success) {
      throw new LovoraContractError("The sign-in response didn't match the contract", { cause: result.error });
    }
    return result.data;
  }

  // ─── Chat ─────────────────────────────────────────────────────────────────

  /**
   * One chat sync. Without `since`: the latest page (or the page before
   * `before`). With `since`: every message created, edited, reacted to or
   * deleted after that moment — exactly what the delta-sync loop consumes.
   */
  readonly chat = {
    sync: (input: { since?: string | null; before?: number | null; signal?: AbortSignal } = {}): Promise<ChatSync> => {
      const params = new URLSearchParams();
      if (input.since) params.set("since", input.since);
      if (input.before !== undefined && input.before !== null) params.set("before", String(input.before));
      const qs = params.toString();
      return this.transport.request<ChatSync>(`/api/chat${qs ? `?${qs}` : ""}`, { signal: input.signal });
    },
    /**
     * Apply one chat action. Every action is idempotent server-side (by
     * `clientId` for sends, by monotonic state for the rest), so the
     * transport may retry it after a network failure without duplicating.
     * Domain failures ("that message is gone") arrive as
     * `{ok:false,error}` — the server answers them with 422, which this
     * method folds back into the result union instead of throwing.
     */
    apply: async (action: ChatAction): Promise<ChatActionResult> => {
      try {
        return await this.transport.request<ChatActionResult>("/api/chat", { method: "POST", body: action, idempotent: true });
      } catch (error) {
        if (error instanceof LovoraApiError && error.status === 422) {
          const body = error.body as { ok?: boolean; error?: string } | undefined;
          return { ok: false, error: body?.error ?? error.serverMessage };
        }
        throw error;
      }
    },
  };

  // ─── Calls ────────────────────────────────────────────────────────────────

  readonly calls = {
    sync: (input: { id: string; after?: number; signal?: AbortSignal }): Promise<CallSync> => {
      const params = new URLSearchParams({ id: input.id, after: String(input.after ?? 0) });
      return this.transport.request<CallSync>(`/api/call?${params}`, { signal: input.signal });
    },
    /** Never retried automatically: starting/ending a call has side effects. */
    apply: (action: CallAction): Promise<{ ok: boolean; call?: CallSync["call"]; error?: string }> =>
      this.transport.request("/api/call", { method: "POST", body: action, idempotent: false }),
    /** Short-lived ICE servers (STUN/TURN) for a new call. */
    ice: (): Promise<{ iceServers: unknown[] }> =>
      this.transport.request("/api/call/ice", { idempotent: true }),
  };

  // ─── Together room ────────────────────────────────────────────────────────

  readonly room = {
    /**
     * One room read. `v` is the version already held (the reply's `state` is
     * omitted when unchanged); `after` the last event id seen. The reply
     * stamps `serverNow` as it leaves, so the caller can estimate the
     * server's clock from the round trip.
     */
    sync: (input: { v?: number; after?: number; signal?: AbortSignal }): Promise<RoomPayload> => {
      const params = new URLSearchParams({ v: String(input.v ?? -1), after: String(input.after ?? 0) });
      return this.transport.request<RoomPayload>(`/api/room?${params}`, { signal: input.signal });
    },
    /** One room action; the reply is a full read. Side-effecting: never retried by the transport. */
    apply: (action: RoomAction, input?: { after?: number }): Promise<RoomPayload> => {
      const params = new URLSearchParams({ after: String(input?.after ?? 0) });
      return this.transport.request(`/api/room?${params}`, { method: "POST", body: action, idempotent: false });
    },
  };

  // ─── Presence ─────────────────────────────────────────────────────────────

  readonly pulse = {
    /**
     * One heartbeat. `leave` marks the person away; otherwise the response
     * carries partner presence, unread chat, room state and a live call.
     * Safe to retry: the server's writes are monotonic (lastSeenAt, max id).
     */
    beat: (beat: PulseBeat = {}): Promise<PulseResponse | null> =>
      this.transport.request<PulseResponse | null>("/api/pulse", {
        method: "POST",
        body: beat,
        idempotent: true,
        // A 204 on `leave` parses to null through the empty-body path.
      }),
  };

  // ─── Push devices ─────────────────────────────────────────────────────────

  readonly push = {
    registerDevice: async (registration: DeviceRegistration): Promise<{ ok: true }> => {
      const parsed = deviceRegistrationSchema.parse(registration);
      // Upsert by token: a retry re-registers the same device, never duplicates.
      return this.transport.request("/api/push/device", { method: "POST", body: parsed, idempotent: true });
    },
    removeDevice: async (removal: DeviceRemoval): Promise<{ ok: true }> => {
      const parsed = deviceRemovalSchema.parse(removal);
      return this.transport.request("/api/push/device", { method: "POST", body: { ...parsed, remove: true }, idempotent: true });
    },
  };

  // ─── Media ────────────────────────────────────────────────────────────────

  readonly media = {
    /**
     * One multipart upload of a chat attachment. Never retried by the
     * transport; a lost response leaves a stored-but-unsent attachment, which
     * the caller treats as a failed send (the row is cleaned up with the
     * chat's orphan sweep).
     */
    uploadAttachment: async (form: FormData): Promise<AttachmentResult> => {
      const raw = await this.transport.request<unknown>("/api/media/attachment", { method: "POST", form, idempotent: false });
      const result = attachmentResultSchema.safeParse(raw);
      if (!result.success) {
        throw new LovoraContractError("The upload response didn't match the contract", { cause: result.error });
      }
      return result.data;
    },
  };

  // ─── Shared gallery ───────────────────────────────────────────────────────

  readonly gallery = {
    /**
     * One page of the couple's gallery, newest first. Filters compose
     * (kind × source × collection × by); `cursor` continues a shelf.
     * Plain reads — the transport may retry them freely.
     */
    page: (input: { kind?: string | null; by?: string | null; collection?: string | null; source?: string | null; cursor?: string | null; signal?: AbortSignal } = {}): Promise<GalleryPage> => {
      const params = new URLSearchParams();
      if (input.kind) params.set("kind", input.kind);
      if (input.by) params.set("by", input.by);
      if (input.collection) params.set("collection", input.collection);
      if (input.source) params.set("source", input.source);
      if (input.cursor) params.set("cursor", input.cursor);
      const qs = params.toString();
      return this.transport.request<GalleryPage>(`/api/gallery${qs ? `?${qs}` : ""}`, { signal: input.signal });
    },
    /** Counts for the gallery summary — one round trip. */
    stats: (input: { signal?: AbortSignal } = {}): Promise<GalleryStats> =>
      this.transport.request<GalleryStats>("/api/gallery/stats", { signal: input.signal }),
    /** One card with its comments (read-only on native; composing stays on the web). */
    item: (id: string, input: { signal?: AbortSignal } = {}): Promise<GalleryItemDetail> =>
      this.transport.request<GalleryItemDetail>(`/api/gallery/${id}`, { signal: input.signal }),
  };

  // ─── Home ─────────────────────────────────────────────────────────────────

  readonly home = {
    /** The journey, the daily question and presence, validated at runtime. */
    get: (input: { signal?: AbortSignal } = {}): Promise<HomeView> => this.validatedGet("/api/home", homeViewSchema, input.signal),
    /** Answer today's question. Reveal happens only once both have answered. */
    answer: async (body: AnswerBody): Promise<HomeView> => {
      const parsed = answerBodySchema.parse(body);
      const raw = await this.transport.request<unknown>("/api/home", { method: "POST", body: parsed, idempotent: true });
      const result = homeViewSchema.safeParse(raw);
      if (!result.success) {
        throw new LovoraContractError("The home response didn't match the contract", { cause: result.error });
      }
      return result.data;
    },
  };

  private async validatedGet<S extends z.ZodType>(path: string, schema: S, signal?: AbortSignal): Promise<z.output<S>> {
    const raw = await this.transport.request<unknown>(path, { signal });
    const result = schema.safeParse(raw);
    if (!result.success) {
      throw new LovoraContractError(`The response from ${path} didn't match the contract`, { cause: result.error });
    }
    return result.data;
  }
}

export function createLovoraClient(options: LovoraClientOptions): LovoraClient {
  return new LovoraClient(options);
}
