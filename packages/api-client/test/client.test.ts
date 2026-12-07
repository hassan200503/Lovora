import { describe, expect, it, vi } from "vitest";
import { LovoraContractError, LovoraNetworkError, LovoraUnauthorizedError } from "../src/error";
import { createLovoraClient } from "../src/client";
import { newClientId } from "../src/wire/chat";

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

const goodToken =
  "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJwMVtiX2MiLCJzbGciOiJhbGV4IiwidmVyIjowfQ.sig";

function clientWith(script: (url: string, init: RequestInit) => Response | Promise<Response>) {
  const impl = vi.fn(async (url: string | URL, init: RequestInit = {}) => script(String(url), init)) as unknown as typeof fetch;
  return createLovoraClient({ baseUrl: "https://api.test", fetchImpl: impl, sleep: async () => {} });
}

describe("LovoraClient", () => {
  it("signs in and returns the validated auth result", async () => {
    const client = clientWith((url, init) => {
      expect(url).toBe("https://api.test/api/auth/native");
      expect(JSON.parse(String(init.body))).toEqual({ mode: "password", email: "a@b.co", password: "pw" });
      return jsonResponse(200, { ok: true, token: goodToken, expiresAt: "2026-01-01T00:00:00Z", me: { id: "p1", displayName: "Alex", nickname: null, slug: "alex" } });
    });
    const result = await client.auth.signIn({ email: "a@b.co", password: "pw" });
    expect(result.me.slug).toBe("alex");
    expect(result.token).toBe(goodToken);
  });

  it("throws a contract error when the auth result is malformed", async () => {
    const client = clientWith(() => jsonResponse(200, { ok: true, token: 42 }));
    await expect(client.auth.signIn({ email: "a@b.co", password: "pw" })).rejects.toBeInstanceOf(LovoraContractError);
  });

  it("maps chat actions to the result union, including domain errors", async () => {
    const client = clientWith((_url, init) => {
      const body = JSON.parse(String(init.body));
      if (body.type === "send") return jsonResponse(200, { ok: true, message: { id: 7, clientId: body.clientId, slug: "alex", kind: "text", body: "hi", attachment: null, replyTo: null, call: null, reactions: {}, deleted: false, edited: false, createdAt: "t", updatedAt: "t" } });
      return jsonResponse(422, { ok: false, error: "That message is gone." });
    });
    const sent = await client.chat.apply({ type: "send", clientId: newClientId(), body: "hi" });
    expect(sent.ok).toBe(true);
    const failed = await client.chat.apply({ type: "delete", id: 9, scope: "everyone" });
    expect(failed).toEqual({ ok: false, error: "That message is gone." });
  });

  it("validates the home view and rejects a bad one", async () => {
    const view = {
      serverNow: "now", couple: { name: "Us", startedOn: "2024-01-01", nextMeetOn: null },
      daysTogether: 100, chapter: "C", nextMeetInDays: null,
      members: [{ id: "p1", slug: "alex", displayName: "Alex", avatarUrl: null, role: "me" }],
      question: { day: "2026-01-01", text: "Q", myAnswered: false, bothAnswered: false, mine: null, theirs: null },
      verse: { segments: [{ t: "We", em: false }] }, presence: [], unread: 0,
    };
    const good = clientWith(() => jsonResponse(200, view));
    await expect(good.home.get()).resolves.toMatchObject({ daysTogether: 100 });

    const bad = clientWith(() => jsonResponse(200, { ...view, daysTogether: "lots" }));
    await expect(bad.home.get()).rejects.toBeInstanceOf(LovoraContractError);
  });

  it("registers and removes a device with a validated body", async () => {
    const bodies: unknown[] = [];
    const client = clientWith((url, init) => {
      expect(url).toBe("https://api.test/api/push/device");
      bodies.push(JSON.parse(String(init.body)));
      return jsonResponse(200, { ok: true });
    });
    await expect(client.push.registerDevice({ expoToken: "ExpoToken/abc", platform: "ios", appVersion: "1.0.0" })).resolves.toEqual({ ok: true });
    await expect(client.push.removeDevice({ expoToken: "ExpoToken/abc" })).resolves.toEqual({ ok: true });
    expect(bodies[0]).toMatchObject({ expoToken: "ExpoToken/abc", platform: "ios" });
    expect(bodies[1]).toMatchObject({ expoToken: "ExpoToken/abc", remove: true });
  });

  it("rejects an invalid device registration before any request is made", async () => {
    const client = clientWith(() => {
      throw new Error("must not be called");
    });
    await expect(client.push.registerDevice({ expoToken: "x", platform: "ios" })).rejects.toThrow();
  });

  it("sends the pulse beat and tolerates an empty 204", async () => {
    const client = clientWith((_url, init) => {
      expect(JSON.parse(String(init.body))).toEqual({ place: "chat", after: 12 });
      return new Response(null, { status: 204 });
    });
    await expect(client.pulse.beat({ place: "chat", after: 12 })).resolves.toBeUndefined();
  });

  it("raises unauthorized for an expired session", async () => {
    const client = clientWith(() => jsonResponse(401, { error: "Sign in first" }));
    await expect(client.chat.sync()).rejects.toBeInstanceOf(LovoraUnauthorizedError);
  });

  it("raises a network error when the server is unreachable", async () => {
    const impl = vi.fn(async () => {
      throw new TypeError("load failed");
    }) as unknown as typeof fetch;
    const client = createLovoraClient({ baseUrl: "https://api.test", fetchImpl: impl, retries: 1, sleep: async () => {} });
    await expect(client.calls.apply({ action: "start", kind: "audio" })).rejects.toBeInstanceOf(LovoraNetworkError);
  });

  it("serializes query params for delta syncs and call syncs", async () => {
    const urls: string[] = [];
    const client = clientWith((url) => {
      urls.push(url);
      return jsonResponse(200, { serverNow: "n", messages: [], removed: [], partner: null, myReadUpTo: 0 });
    });
    await client.chat.sync({ since: "2026-01-01T00:00:00.000Z" });
    await client.calls.sync({ id: "d0f3a4b2-1111-2222-3333-444455556666", after: 4 });
    expect(urls[0]).toContain("since=2026-01-01T00%3A00%3A00.000Z");
    expect(urls[1]).toContain("after=4");
  });

  it("uploads a chat attachment and validates the result", async () => {
    const client = clientWith((url, init) => {
      expect(url).toBe("https://api.test/api/media/attachment");
      expect(init.body).toBeInstanceOf(FormData);
      const headers = new Headers(init.headers);
      expect(headers.get("content-type")).toBeNull(); // the boundary belongs to FormData
      return jsonResponse(200, { ok: true, id: "m_123", width: 1080, height: 1920, durationSec: null });
    });
    const form = new FormData();
    form.set("kind", "photo");
    form.set("file", new File(["bytes"], "photo.jpg", { type: "image/jpeg" }));
    const result = await client.media.uploadAttachment(form);
    expect(result).toEqual({ ok: true, id: "m_123", width: 1080, height: 1920, durationSec: null });
  });

  it("throws a contract error for a malformed upload result", async () => {
    const client = clientWith(() => jsonResponse(200, { ok: true, id: 42 }));
    const form = new FormData();
    form.set("kind", "song");
    form.set("file", new File(["bytes"], "voice.m4a", { type: "audio/x-m4a" }));
    await expect(client.media.uploadAttachment(form)).rejects.toBeInstanceOf(LovoraContractError);
  });
});

describe("newClientId", () => {
  it("produces 32 hex characters and unique values", () => {
    const a = newClientId();
    expect(a).toMatch(/^[0-9a-f]{32}$/);
    expect(a).not.toBe(newClientId());
  });
});
