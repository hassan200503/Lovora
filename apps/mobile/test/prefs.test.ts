import { describe, expect, it } from "vitest";
import { DEFAULT_PREFS, parsePrefs } from "../src/core/prefs-schema";

describe("prefs parsing", () => {
  it("accepts the defaults when nothing is stored", () => {
    expect(parsePrefs(null)).toEqual(DEFAULT_PREFS);
  });

  it("reads a stored choice", () => {
    expect(parsePrefs(JSON.stringify({ world: "sage", lock: true }))).toEqual({ world: "sage", lock: true });
  });

  it("refuses a world the accents don't know", () => {
    expect(parsePrefs(JSON.stringify({ world: "neon", lock: false }))).toEqual({ world: null, lock: false });
  });

  it("survives corrupted storage", () => {
    expect(parsePrefs("{oops")).toEqual(DEFAULT_PREFS);
  });
});
