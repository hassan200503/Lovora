import { describe, expect, it } from "vitest";
import { HOME_SCENES, homeSceneFor } from "./scenes";

describe("home scenes", () => {
  it("keeps every scene complete and uniquely identified", () => {
    expect(new Set(HOME_SCENES.map((scene) => scene.id)).size).toBe(HOME_SCENES.length);
    for (const scene of HOME_SCENES) {
      expect(scene.src).toMatch(/^\/media\/loops\/home\/[\w-]+\.mp4$/);
      expect(scene.poster).toMatch(/^\/media\/loops\/home\/[\w-]+\.jpg$/);
      expect(scene.label.length).toBeGreaterThan(0);
      expect(scene.title.length).toBeGreaterThan(0);
      expect(scene.caption.length).toBeGreaterThan(0);
      expect(scene.alt.length).toBeGreaterThan(0);
    }
  });

  it("picks the same scene for the same day and moves through each mood", () => {
    for (let day = 0; day < HOME_SCENES.length; day += 1) {
      expect(homeSceneFor(day)).toBe(day);
    }
    expect(homeSceneFor(365)).toBe(365 % HOME_SCENES.length);
  });

  it("survives missing, fractional and negative seeds", () => {
    expect(homeSceneFor(Number.NaN)).toBe(0);
    expect(homeSceneFor(Number.POSITIVE_INFINITY)).toBe(0);
    expect(homeSceneFor(-4)).toBe(1);
    expect(homeSceneFor(2.9)).toBe(2);
  });
});
