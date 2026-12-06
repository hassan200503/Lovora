import { describe, expect, it } from "vitest";
import { fromNow, messageStamp, prettyDay } from "../src/core/time";

// A fixed "now": 2025-06-01 12:00 local.
const NOW = new Date(2025, 5, 1, 12, 0, 0).getTime();

describe("time", () => {
  it("renders presence recency", () => {
    expect(fromNow(new Date(NOW - 20_000).toISOString(), NOW)).toBe("just now");
    expect(fromNow(new Date(NOW - 5 * 60_000).toISOString(), NOW)).toBe("5m ago");
    expect(fromNow(new Date(NOW - 3 * 3_600_000).toISOString(), NOW)).toBe("3h ago");
    expect(fromNow(new Date(NOW - 2 * 86_400_000).toISOString(), NOW)).toBe("2d ago");
  });

  it("stamps today's messages with the clock only", () => {
    const tenFortyTwo = new Date(2025, 5, 1, 10, 42).toISOString();
    expect(messageStamp(tenFortyTwo, NOW)).toBe("10:42");
  });

  it("stamps older messages with the date", () => {
    const mayFirst = new Date(2025, 4, 1, 9, 5).toISOString();
    expect(messageStamp(mayFirst, NOW)).toMatch(/^May 1 · 09:05$/);
  });

  it("formats the daily-question dateline", () => {
    expect(prettyDay("2025-06-01", NOW)).toBe("June 1");
  });

  it("degrades gracefully on garbage", () => {
    expect(fromNow("not-a-date", NOW)).toBe("");
    expect(messageStamp("not-a-date", NOW)).toBe("");
    expect(prettyDay("not-a-date", NOW)).toBe("not-a-date");
  });
});
