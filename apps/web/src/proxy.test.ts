import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { proxy } from "./proxy";

function request(path: string, cookie?: string) {
  const headers = cookie ? { cookie } : undefined;
  return new NextRequest(`http://localhost:3000${path}`, { headers });
}

/** The response is a redirect when the proxy bounces a signed-out visitor to /login. */
function bounced(path: string, cookie?: string) {
  return proxy(request(path, cookie)).headers.get("location")?.includes("/login") ?? false;
}

describe("proxy public surfaces", () => {
  it("lets crawlers and signed-out visitors reach the indexable pages", () => {
    for (const path of ["/", "/couples", "/sitemap.xml", "/terms", "/privacy", "/login", "/welcome", "/recover", "/join/tok_abc", "/media/og-lovora.jpg"]) {
      expect(bounced(path), `${path} must be public`).toBe(false);
    }
  });

  it("keeps the app behind the session cookie", () => {
    for (const path of ["/together", "/together/chat", "/welcome/invite", "/settings", "/api/cron/reminders"]) {
      expect(bounced(path), `${path} must require a session`).toBe(true);
    }
  });

  it("lets a session through everywhere", () => {
    expect(bounced("/together", "lovora_session=smoke")).toBe(false);
  });
});
