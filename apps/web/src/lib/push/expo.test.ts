import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { expoMessageFor, sendExpoBatch, type ExpoDevice, type PushPayload } from "./server";

const device = (platform: "ios" | "android"): ExpoDevice => ({ id: "d1", platform, expoToken: `ExponentPushToken[${platform}]` });

const messagePayload = { type: "message", title: "Sam", body: "Miss you ❤️", url: "/together/chat", tag: "chat" } as const;
const callPayload: PushPayload = { type: "call", callId: "c1", kind: "video", title: "Sam", body: "Incoming video call", url: "/together/chat?call=c1", token: "sig" };
const high = { ttl: 30, urgency: "high" as const };
const normal = { ttl: 3600, urgency: "normal" as const };

describe("expoMessageFor", () => {
  it("routes messages to the messages channel with the payload's urgency", () => {
    const m = expoMessageFor(device("android"), messagePayload, normal);
    expect(m.to).toBe("ExponentPushToken[android]");
    expect(m.channelId).toBe("messages");
    expect(m.priority).toBe("normal");
    expect(m.interruptionLevel).toBeUndefined();
    expect(m.data).toEqual(messagePayload);
  });

  it("rings calls on the calls channel, high priority, and time-sensitive on iOS", () => {
    const ios = expoMessageFor(device("ios"), callPayload, high);
    expect(ios.channelId).toBe("calls");
    expect(ios.priority).toBe("high");
    expect(ios.interruptionLevel).toBe("timeSensitive");
    expect(ios.sound).toBe("default");

    const android = expoMessageFor(device("android"), callPayload, high);
    expect(android.channelId).toBe("calls");
    expect(android.interruptionLevel).toBeUndefined();
  });

  it("keeps the decline token and call id inside data, not in plain-text fields", () => {
    const m = expoMessageFor(device("ios"), callPayload, high);
    expect(m.data).toEqual(callPayload);
    expect(m.body).toBe("Incoming video call");
  });
});

describe("sendExpoBatch", () => {
  afterEach(() => {
    delete process.env.EXPO_PUSH_URL;
  });

  it("posts a JSON batch to the Expo endpoint and counts delivered tickets", async () => {
    process.env.EXPO_PUSH_URL = "https://push.test/send";
    let seenUrl = "";
    let seenBody: unknown;
    const fetchImpl = (async (url: string | URL, init?: RequestInit) => {
      seenUrl = String(url);
      seenBody = JSON.parse(String(init?.body));
      return new Response(JSON.stringify({ data: [{ status: "ok" }, { status: "error", message: "failed", details: { error: "DeviceNotRegistered" } }] }), { status: 200 });
    }) as unknown as typeof fetch;

    const result = await sendExpoBatch([expoMessageFor(device("ios"), messagePayload, normal), expoMessageFor(device("android"), messagePayload, normal)], fetchImpl);
    expect(seenUrl).toBe("https://push.test/send");
    expect(Array.isArray(seenBody)).toBe(true);
    expect(result.delivered).toBe(1);
    expect(result.deadTokens).toEqual(["ExponentPushToken[android]"]);
  });

  it("treats a service failure as best-effort: nothing delivered, nothing pruned", async () => {
    const fetchImpl = (async () => {
      throw new TypeError("network down");
    }) as unknown as typeof fetch;
    const result = await sendExpoBatch([expoMessageFor(device("ios"), messagePayload, normal)], fetchImpl);
    expect(result).toEqual({ delivered: 0, deadTokens: [] });
  });

  it("handles a non-200 service response without throwing", async () => {
    const fetchImpl = (async () => new Response("no", { status: 502 })) as unknown as typeof fetch;
    const result = await sendExpoBatch([expoMessageFor(device("ios"), messagePayload, normal)], fetchImpl);
    expect(result).toEqual({ delivered: 0, deadTokens: [] });
  });
});
