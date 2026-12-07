/**
 * The HTTP transport every Lovora client call goes through.
 *
 * Design rules, in priority order:
 *
 * 1. **Idempotency is explicit.** A request declares whether retrying it is
 *    safe. Only idempotent requests are ever retried, no matter how the
 *    server behaved — the chat send survives a retry because its `clientId`
 *    makes the server treat it as the same message, so `send` is marked
 *    idempotent, while starting a call is not.
 * 2. **Timeouts always exist.** A hanging request resolves as a
 *    `LovoraNetworkError` after `timeoutMs`; the caller never waits forever.
 * 3. **The token is the caller's property.** The transport reads it fresh on
 *    every request through the injected `getToken`, so a refresh performed by
 *    the app applies to the very next call.
 * 4. **Runs anywhere.** Standard fetch + AbortController only — Hermes, Node
 *    and browsers. No Node built-ins, no XMLHttpRequest.
 */
import { LovoraApiError, LovoraNetworkError, LovoraUnauthorizedError, isRetriableStatus } from "./error";

export type TransportOptions = {
  /** Base URL without a trailing slash, e.g. "https://lovora-app.vercel.app". */
  baseUrl: string;
  /**
   * Read fresh per request; return null for anonymous calls. May be async —
   * native apps read the token from Keychain/Keystore per request.
   */
  getToken?: () => string | null | undefined | Promise<string | null | undefined>;
  fetchImpl?: typeof fetch;
  /** Total time for one attempt. Default 15s. */
  timeoutMs?: number;
  /** Extra attempts after the first for idempotent requests. Default 2. */
  retries?: number;
  /** Backoff base in ms; attempt n waits base·2ⁿ plus jitter. Default 250. */
  backoffMs?: number;
  /** Jitter source; defaults to Math.random. Injectable for tests. */
  jitter?: () => number;
  /** Sleep between attempts; defaults to a real timer. Injectable for tests. */
  sleep?: (ms: number) => Promise<void>;
};

export type RequestOptions = {
  method?: "GET" | "POST";
  /** JSON body; omitted for GET. */
  body?: unknown;
  /** Multipart body (file uploads). Never JSON-stringified, never retried. */
  form?: FormData;
  /** Retrying is safe (GET semantics, or a request the server dedupes). */
  idempotent?: boolean;
  timeoutMs?: number;
  /** The caller handles 401 itself (e.g. the refresh flow). */
  allowUnauthorized?: boolean;
  signal?: AbortSignal;
};

export type Json = Record<string, unknown> | unknown[] | string | number | boolean | null;

export class Transport {
  private readonly baseUrl: string;
  private readonly getToken?: TransportOptions["getToken"];
  private readonly fetchImpl: typeof fetch;
  private readonly timeoutMs: number;
  private readonly retries: number;
  private readonly backoffMs: number;
  private readonly jitter: () => number;
  private readonly sleep: (ms: number) => Promise<void>;

  constructor(options: TransportOptions) {
    const base = options.baseUrl.trim().replace(/\/+$/, "");
    if (!/^https?:\/\//.test(base)) throw new Error(`baseUrl must be an http(s) URL, got ${options.baseUrl}`);
    this.baseUrl = base;
    this.getToken = options.getToken;
    this.fetchImpl = options.fetchImpl ?? ((...args) => fetch(...args));
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.retries = options.retries ?? 2;
    this.backoffMs = options.backoffMs ?? 250;
    this.jitter = options.jitter ?? Math.random;
    this.sleep =
      options.sleep ??
      ((ms) => new Promise((resolve) => {
        setTimeout(resolve, ms);
      }));
  }

  /** Absolute URL for a path like "/api/chat". */
  url(path: string): string {
    if (!path.startsWith("/")) throw new Error(`path must start with /, got ${path}`);
    return `${this.baseUrl}${path}`;
  }

  async request<T>(path: string, options: RequestOptions = {}): Promise<T> {
    const method = options.method ?? "GET";
    // A multipart upload is never retried: the server may have stored it
    // before the response was lost, and a second attempt would double-store.
    const idempotent = (options.idempotent ?? method === "GET") && options.form === undefined;
    const maxAttempts = (idempotent ? this.retries : 0) + 1;
    let lastError: unknown;

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      if (attempt > 0) {
        const wait = this.delayFor(attempt, lastError);
        if (wait !== null) await this.sleep(wait);
      }
      try {
        return await this.attempt<T>(path, options, method);
      } catch (error) {
        lastError = error;
        const retriable = error instanceof LovoraNetworkError || (error instanceof LovoraApiError && isRetriableStatus(error.status));
        const signalAborted = options.signal?.aborted ?? false;
        if (!retriable || signalAborted || attempt + 1 >= maxAttempts) throw error;
      }
    }
    /* c8 ignore next — the loop always returns or throws. */
    throw lastError;
  }

  /** Exposed for the push fan-out and tests: one attempt, no retries. */
  private async attempt<T>(path: string, options: RequestOptions, method: "GET" | "POST"): Promise<T> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(new DOMException("Timeout", "AbortError")), options.timeoutMs ?? this.timeoutMs);
    const onOuterSignal = options.signal ? () => controller.abort(options.signal!.reason) : undefined;
    if (options.signal && onOuterSignal) {
      if (options.signal.aborted) controller.abort(options.signal.reason);
      else options.signal.addEventListener("abort", onOuterSignal, { once: true });
    }

    // URL and body are built outside the try: a programming error (a bad
    // path, an unserialisable body) must surface as itself, never dressed up
    // as a network failure.
    const url = this.url(path);
    const headers: Record<string, string> = { accept: "application/json" };
    const token = await this.getToken?.();
    if (token) headers.authorization = `Bearer ${token}`;
    if (options.body !== undefined) headers["content-type"] = "application/json";
    // FormData sets its own multipart boundary; no content-type here.

    // The token read may have taken a turn (async provider): if the caller
    // aborted in the meantime, fail fast exactly as fetch itself would.
    if (options.signal?.aborted) throw new LovoraNetworkError("Aborted", { cause: options.signal.reason });

    let response: Response;
    try {
      response = await this.fetchImpl(url, {
        method,
        headers,
        body: options.form ?? (options.body !== undefined ? JSON.stringify(options.body) : undefined),
        signal: controller.signal,
        // Credentials are never sent: native auth is the bearer token, and
        // cookie sessions stay a web-only concern.
        credentials: "omit",
        cache: "no-store",
      });
    } catch (cause) {
      throw new LovoraNetworkError("Network unavailable", { cause });
    } finally {
      clearTimeout(timeout);
      if (options.signal && onOuterSignal) options.signal.removeEventListener("abort", onOuterSignal);
    }

    if (response.status === 401 && !options.allowUnauthorized) throw new LovoraUnauthorizedError(await errorMessage(response));
    if (!response.ok) {
      const { message, body } = await errorBody(response);
      throw new LovoraApiError(response.status, message, retryAfterOf(response), body);
    }

    const text = await response.text();
    if (!text) return undefined as T;
    try {
      return JSON.parse(text) as T;
    } catch (cause) {
      throw new LovoraNetworkError("The server response was not valid JSON", { cause });
    }
  }

  /** Backoff for attempt `n` (1-based); honours Retry-After for 429s. */
  private delayFor(attempt: number, lastError: unknown): number | null {
    if (lastError instanceof LovoraApiError && lastError.retryAfterSeconds !== null) return lastError.retryAfterSeconds * 1000;
    const base = this.backoffMs * 2 ** (attempt - 1);
    return Math.round(base * (1 + 0.3 * this.jitter()));
  }

  get base(): string {
    return this.baseUrl;
  }
}

async function errorMessage(response: Response): Promise<string> {
  const { message } = await errorBody(response);
  return message;
}

/** Reads an error body once: the message for the exception, the body for callers that treat 422s as results. */
async function errorBody(response: Response): Promise<{ message: string; body?: unknown }> {
  try {
    const body = (await response.json()) as { error?: unknown };
    return { message: typeof body?.error === "string" ? body.error : "", body };
  } catch {
    return { message: "" };
  }
}

function retryAfterOf(response: Response): number | null {
  const value = response.headers?.get?.("retry-after");
  if (!value) return null;
  const seconds = Number(value);
  return Number.isFinite(seconds) && seconds >= 0 && seconds <= 120 ? seconds : null;
}
