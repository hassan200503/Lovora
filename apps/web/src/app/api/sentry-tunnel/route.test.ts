import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@sentry/nextjs/tunnel", () => ({
  POST: vi.fn(async () => new Response(null, { status: 200 })),
}));
vi.mock("@/lib/actions/request-meta", () => ({
  clientIp: vi.fn(async () => "203.0.113.9"),
}));
vi.mock("@/lib/security/rate-limit", () => ({
  consumeRate: vi.fn(async () => ({ ok: true }) as const),
}));

import { POST } from "./route";
import { consumeRate } from "@/lib/security/rate-limit";
import { POST as sdkForward } from "@sentry/nextjs/tunnel";

const post = (headers: Record<string, string> = {}) =>
  new Request("http://localhost/api/sentry-tunnel", { method: "POST", headers, body: "{}" });

afterEach(() => {
  vi.clearAllMocks();
  vi.mocked(consumeRate).mockResolvedValue({ ok: true });
});

describe("Sentry envelope tunnel", () => {
  it("forwards envelopes within the size and rate limits", async () => {
    const res = await POST(post({ "content-length": "2" }));
    expect(res.status).toBe(200);
    expect(sdkForward).toHaveBeenCalledTimes(1);
    expect(sdkForward).toHaveBeenCalledWith(expect.any(Request));
  });

  it("rejects oversized envelopes before any forwarding", async () => {
    const res = await POST(post({ "content-length": String(2_000_000) }));
    expect(res.status).toBe(413);
    expect(sdkForward).not.toHaveBeenCalled();
  });

  it("stops forwarding when the rate brake trips", async () => {
    vi.mocked(consumeRate).mockResolvedValue({ ok: false, retryAfterSeconds: 30 });
    const res = await POST(post({ "content-length": "2" }));
    expect(res.status).toBe(429);
    expect(res.headers.get("Retry-After")).toBe("30");
    expect(sdkForward).not.toHaveBeenCalled();
  });
});
