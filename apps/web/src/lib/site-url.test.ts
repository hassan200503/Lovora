import { afterEach, describe, expect, it } from "vitest";
import { siteUrl } from "./site-url";

const saved = { app: process.env.APP_URL, vercel: process.env.VERCEL_PROJECT_PRODUCTION_URL };

afterEach(() => {
  if (saved.app === undefined) delete process.env.APP_URL;
  else process.env.APP_URL = saved.app;
  if (saved.vercel === undefined) delete process.env.VERCEL_PROJECT_PRODUCTION_URL;
  else process.env.VERCEL_PROJECT_PRODUCTION_URL = saved.vercel;
});

describe("siteUrl", () => {
  it("prefers an explicit APP_URL, trimmed", () => {
    process.env.APP_URL = "https://lovora.app/";
    process.env.VERCEL_PROJECT_PRODUCTION_URL = "other.example";
    expect(siteUrl()).toBe("https://lovora.app");
  });

  it("falls back to the Vercel production domain", () => {
    delete process.env.APP_URL;
    process.env.VERCEL_PROJECT_PRODUCTION_URL = "lovora-app.vercel.app";
    expect(siteUrl()).toBe("https://lovora-app.vercel.app");
  });

  it("falls back to localhost for local development", () => {
    delete process.env.APP_URL;
    delete process.env.VERCEL_PROJECT_PRODUCTION_URL;
    expect(siteUrl()).toBe("http://localhost:3000");
  });
});
