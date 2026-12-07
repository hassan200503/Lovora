import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ cookies: vi.fn(), headers: vi.fn() }));

import { bearerToken } from "./session";

describe("bearerToken", () => {
  it("accepts a well-formed bearer JWT", () => {
    const token = "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJwMSJ9.c2ln";
    expect(bearerToken(`Bearer ${token}`)).toBe(token);
    expect(bearerToken(`bearer   ${token}`)).toBe(token);
  });

  it("rejects everything that is not a three-segment JWT bearer", () => {
    expect(bearerToken(null)).toBeNull();
    expect(bearerToken("")).toBeNull();
    expect(bearerToken("Bearer")).toBeNull();
    expect(bearerToken("Bearer only-one-segment")).toBeNull();
    expect(bearerToken("Bearer a.b")).toBeNull();
    expect(bearerToken("Basic dXNlcjpwYXNz")).toBeNull();
    expect(bearerToken("Bearer <script>alert(1)</script>")).toBeNull();
    expect(bearerToken("Bearer ../etc/passwd")).toBeNull();
  });

  it("never leaks surrounding whitespace into the token", () => {
    expect(bearerToken("  Bearer eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJwMSJ9.c2ln  ")).toBe("eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJwMSJ9.c2ln");
  });
});
