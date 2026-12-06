import { describe, expect, it, vi } from "vitest";
import { LovoraApiError, LovoraNetworkError, LovoraUnauthorizedError } from "../src/error";
import { Transport } from "../src/transport";

type FetchCall = { url: string; init: RequestInit };

function fetchScript(script: (call: FetchCall, attempt: number) => Response | Promise<Response>) {
  const calls: FetchCall[] = [];
  const impl = vi.fn(async (url: string | URL, init: RequestInit = {}): Promise<Response> => {
    const call = { url: String(url), init };
    calls.push(call);
    return script(call, calls.length);
  }) as unknown as typeof fetch;
  return { calls, impl };
}

function jsonResponse(status: number, body: unknown, headers: Record<string, string> = {}): Response {
  return new Response(typeof body === "string" ? body : JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", ...headers },
  });
}

const noSleep = async () => {};

describe("Transport", () => {
  it("sends the bearer token and JSON content type", async () => {
    const { calls, impl } = fetchScript(() => jsonResponse(200, { ok: true }));
    const t = new Transport({ baseUrl: "https://api.test", fetchImpl: impl, sleep: noSleep, getToken: () => "tok-1" });
    await t.request("/api/chat", { method: "POST", body: { type: "read", upTo: 3 } });
    const headers = new Headers(calls[0].init.headers);
    expect(headers.get("authorization")).toBe("Bearer tok-1");
    expect(headers.get("content-type")).toBe("application/json");
    expect(calls[0].url).toBe("https://api.test/api/chat");
  });

  it("rejects a baseUrl without a scheme", () => {
    expect(() => new Transport({ baseUrl: "api.test" })).toThrow(/http\(s\)/);
  });

  it("awaits an async token provider (native Keychain reads)", async () => {
    const { calls, impl } = fetchScript(() => jsonResponse(200, { ok: true }));
    const t = new Transport({
      baseUrl: "https://api.test",
      fetchImpl: impl,
      sleep: noSleep,
      getToken: async () => "tok-async",
    });
    await t.request("/api/chat");
    const headers = new Headers(calls[0]!.init.headers);
    expect(headers.get("authorization")).toBe("Bearer tok-async");
  });

  it("sends FormData as multipart and never retries an upload", async () => {
    let attempts = 0;
    const mock = vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit): Promise<Response> => {
      attempts += 1;
      throw new TypeError("load failed"); // would normally be retried if idempotent
    });
    const impl = mock as unknown as typeof fetch;
    const t = new Transport({ baseUrl: "https://api.test", fetchImpl: impl, backoffMs: 1, sleep: noSleep, retries: 3 });
    const form = new FormData();
    form.set("kind", "photo");
    form.set("file", new File(["bytes"], "photo.jpg", { type: "image/jpeg" }));
    await expect(t.request("/api/media/attachment", { method: "POST", form })).rejects.toBeInstanceOf(LovoraNetworkError);
    expect(attempts).toBe(1); // uploads are never retried
    const init = (mock.mock.calls[0]![1] ?? {}) as RequestInit;
    const headers = new Headers(init.headers);
    expect(headers.get("content-type")).toBeNull(); // boundary belongs to FormData
  });

  it("rejects a path without a leading slash", async () => {
    const { impl } = fetchScript(() => jsonResponse(200, {}));
    const t = new Transport({ baseUrl: "https://api.test", fetchImpl: impl, sleep: noSleep });
    await expect(t.request("api/chat")).rejects.toThrow(/must start with/);
  });

  it("retries idempotent GETs on network failure and succeeds", async () => {
    const { calls, impl } = fetchScript((_c, attempt) => {
      if (attempt === 1) throw new TypeError("load failed");
      return jsonResponse(200, { fine: true });
    });
    const t = new Transport({ baseUrl: "https://api.test", fetchImpl: impl, backoffMs: 10, sleep: noSleep });
    await expect(t.request("/api/chat")).resolves.toEqual({ fine: true });
    expect(calls).toHaveLength(2);
  });

  it("never retries a non-idempotent POST", async () => {
    const { calls, impl } = fetchScript(() => {
      throw new TypeError("load failed");
    });
    const t = new Transport({ baseUrl: "https://api.test", fetchImpl: impl, sleep: noSleep });
    await expect(t.request("/api/call", { method: "POST", body: { action: "start" }, idempotent: false })).rejects.toBeInstanceOf(LovoraNetworkError);
    expect(calls).toHaveLength(1);
  });

  it("marks POST idempotent by default only for explicit opt-in", async () => {
    const { calls, impl } = fetchScript((_c, attempt) => {
      if (attempt < 3) throw new TypeError("load failed");
      return jsonResponse(200, { ok: true });
    });
    const t = new Transport({ baseUrl: "https://api.test", fetchImpl: impl, backoffMs: 10, sleep: noSleep });
    // Chat actions are idempotent by contract (clientId dedupe) — 3 attempts.
    await expect(t.request("/api/chat", { method: "POST", body: { type: "read", upTo: 1 }, idempotent: true })).resolves.toEqual({ ok: true });
    expect(calls).toHaveLength(3);
  });

  it("retries retriable statuses but not 401/404/422", async () => {
    for (const status of [401, 404, 422]) {
      const { calls, impl } = fetchScript(() => jsonResponse(status, { error: "no" }));
      const t = new Transport({ baseUrl: "https://api.test", fetchImpl: impl, sleep: noSleep });
      await expect(t.request("/api/chat")).rejects.toBeInstanceOf(LovoraApiError);
      expect(calls).toHaveLength(1);
    }
    const { calls, impl } = fetchScript((_c, attempt) => jsonResponse(attempt === 1 ? 503 : 200, attempt === 1 ? { error: "down" } : { ok: true }));
    const t = new Transport({ baseUrl: "https://api.test", fetchImpl: impl, backoffMs: 10, sleep: noSleep });
    await expect(t.request("/api/chat")).resolves.toEqual({ ok: true });
    expect(calls).toHaveLength(2);
  });

  it("honours Retry-After seconds on 429", async () => {
    const sleeps: number[] = [];
    const { impl } = fetchScript((_c, attempt) => jsonResponse(attempt === 1 ? 429 : 200, attempt === 1 ? { error: "slow down" } : { ok: true }, { "retry-after": "7" }));
    const t = new Transport({ baseUrl: "https://api.test", fetchImpl: impl, backoffMs: 10, sleep: (ms) => { sleeps.push(ms); return noSleep(); } });
    await expect(t.request("/api/chat")).resolves.toEqual({ ok: true });
    expect(sleeps[0]).toBe(7000);
  });

  it("surfaces 401 as LovoraUnauthorizedError without retrying", async () => {
    const { calls, impl } = fetchScript(() => jsonResponse(401, { error: "Sign in first" }));
    const t = new Transport({ baseUrl: "https://api.test", fetchImpl: impl, sleep: noSleep });
    await expect(t.request("/api/chat")).rejects.toBeInstanceOf(LovoraUnauthorizedError);
    expect(calls).toHaveLength(1);
  });

  it("lets the caller opt out of the 401 error (refresh flow)", async () => {
    const { impl } = fetchScript(() => jsonResponse(401, { error: "Sign in first" }));
    const t = new Transport({ baseUrl: "https://api.test", fetchImpl: impl, sleep: noSleep });
    await expect(t.request("/api/auth/native", { method: "POST", body: { mode: "refresh" }, allowUnauthorized: true, idempotent: false })).rejects.toBeInstanceOf(LovoraApiError);
  });

  it("times out a hanging request as a network error", async () => {
    // A fetch that honours its signal, like every real runtime does.
    const impl = ((_url: string | URL, init: RequestInit = {}) =>
      new Promise<Response>((_resolve, reject) => {
        init.signal?.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")), { once: true });
      })) as unknown as typeof fetch;
    const t = new Transport({ baseUrl: "https://api.test", fetchImpl: impl, timeoutMs: 20, sleep: noSleep });
    await expect(t.request("/api/chat")).rejects.toBeInstanceOf(LovoraNetworkError);
  });

  it("propagates an outer abort immediately", async () => {
    const impl = ((_url: string | URL, init: RequestInit = {}) =>
      new Promise<Response>((_resolve, reject) => {
        init.signal?.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")), { once: true });
      })) as unknown as typeof fetch;
    const t = new Transport({ baseUrl: "https://api.test", fetchImpl: impl, timeoutMs: 5_000, sleep: noSleep });
    const controller = new AbortController();
    const pending = t.request("/api/chat", { signal: controller.signal });
    controller.abort();
    await expect(pending).rejects.toBeInstanceOf(LovoraNetworkError);
  });

  it("returns undefined for an empty 200 body (pulse leave → 204)", async () => {
    const { impl } = fetchScript(() => new Response(null, { status: 204 }));
    const t = new Transport({ baseUrl: "https://api.test", fetchImpl: impl, sleep: noSleep });
    await expect(t.request("/api/pulse", { method: "POST", body: { leave: true }, idempotent: true })).resolves.toBeUndefined();
  });

  it("applies exponential backoff with bounded jitter", async () => {
    const sleeps: number[] = [];
    const { impl } = fetchScript((_c, attempt) => {
      if (attempt <= 2) throw new TypeError("load failed");
      return jsonResponse(200, { ok: true });
    });
    const t = new Transport({
      baseUrl: "https://api.test",
      fetchImpl: impl,
      backoffMs: 200,
      jitter: () => 1,
      sleep: (ms) => { sleeps.push(ms); return noSleep(); },
    });
    await t.request("/api/chat");
    // jitter() = 1 → base × 1.3 on both attempts.
    expect(sleeps[0]).toBe(260);
    expect(sleeps[1]).toBe(520);
  });

  it("reads fresh tokens per attempt", async () => {
    let token = "old";
    const { calls, impl } = fetchScript((_c, attempt) => {
      if (attempt === 1) return jsonResponse(503, { error: "no" });
      return jsonResponse(200, { ok: true });
    });
    const t = new Transport({
      baseUrl: "https://api.test",
      fetchImpl: impl,
      backoffMs: 10,
      sleep: noSleep,
      getToken: () => token,
    });
    const pending = t.request("/api/chat");
    token = "new";
    await pending;
    expect(new Headers(calls[0].init.headers).get("authorization")).toBe("Bearer old");
    expect(new Headers(calls[1].init.headers).get("authorization")).toBe("Bearer new");
  });
});
