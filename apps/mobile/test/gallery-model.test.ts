import { describe, expect, it } from "vitest";
import type { GalleryCard, GalleryPage } from "@lovora/api-client";
import { appendPage, cardLabel, emptyGallery, photosOf, replacePage, stageFor, switchFilter, withStats } from "../src/features/gallery/model";

let seq = 0;
function card(overrides: Partial<GalleryCard> = {}): GalleryCard {
  seq += 1;
  return {
    id: `id-${seq}`,
    kind: "photo",
    source: "upload",
    youtubeId: null,
    collection: null,
    title: null,
    artist: null,
    caption: null,
    takenOn: null,
    createdAt: new Date(Date.UTC(2026, 0, seq)).toISOString(),
    width: 100,
    height: 100,
    durationSec: null,
    mime: "image/webp",
    by: { slug: "me", name: "Me", theme: "us" },
    thumbUrl: `https://cdn/thumb-${seq}`,
    url: `https://cdn/full-${seq}`,
    reactions: {},
    comments: 0,
    isNew: false,
    ...overrides,
  };
}

function page(cards: GalleryCard[], nextCursor: string | null): GalleryPage {
  return { items: cards, nextCursor };
}

describe("gallery model", () => {
  it("replace folds a page and detects the end", () => {
    const a = card();
    const b = card();
    const model = replacePage(emptyGallery(), page([a, b], null));
    expect(model.items.map((c) => c.id)).toEqual([a.id, b.id]);
    expect(model.end).toBe(true);
    expect(model.cursor).toBeNull();
  });

  it("replace dedupes a page that repeats an id", () => {
    const a = card();
    const dup = { ...card(), id: a.id };
    const model = replacePage(emptyGallery(), page([a, dup], "c1"));
    expect(model.items).toHaveLength(1);
    expect(model.cursor).toBe("c1");
    expect(model.end).toBe(false);
  });

  it("append adds only new cards and keeps order", () => {
    const a = card();
    const b = card();
    const c = card();
    let model = replacePage(emptyGallery(), page([a, b], "c1"));
    model = appendPage(model, page([b, c], null));
    expect(model.items.map((x) => x.id)).toEqual([a.id, b.id, c.id]);
    expect(model.end).toBe(true);
  });

  it("append after end is a no-op", () => {
    const a = card();
    let model = replacePage(emptyGallery(), page([a], null));
    const late = appendPage(model, page([card()], "c9"));
    expect(late).toBe(model);
  });

  it("switching filters resets the shelf but keeps stats", () => {
    const stats = { total: 3, photos: 2, videos: 1, songs: 0, uploads: 3, youtube: 0, shelves: {}, latestAt: null, unseen: 1 };
    let model = withStats(replacePage(emptyGallery(), page([card()], "c1")), stats);
    model = switchFilter(model, "photo");
    expect(model.filter).toBe("photo");
    expect(model.items).toEqual([]);
    expect(model.end).toBe(false);
    expect(model.stats).toEqual(stats);
    // Same filter twice changes nothing.
    expect(switchFilter(model, "photo")).toBe(model);
  });

  it("stats fold keeps the strip through a refresh", () => {
    const stats = { total: 1, photos: 1, videos: 0, songs: 0, uploads: 1, youtube: 0, shelves: {}, latestAt: "2026-01-01T00:00:00Z", unseen: 2 };
    let model = emptyGallery();
    model = withStats(model, stats);
    model = replacePage(model, page([card()], null));
    expect(model.stats?.unseen).toBe(2);
    expect(model.items).toHaveLength(1);
  });

  it("the viewer's photo pager walks only photos", () => {
    const photo = card();
    const video = card({ kind: "video", source: "youtube", youtubeId: "abc", url: null, mime: null, width: null, height: null });
    const song = card({ kind: "song", source: "youtube", youtubeId: "def", url: null, mime: null, width: null, height: null });
    expect(photosOf([photo, video, song]).map((c) => c.id)).toEqual([photo.id]);
  });

  it("stage selection covers every playable shape", () => {
    expect(stageFor(card())).toBe("photo");
    expect(stageFor(card({ kind: "video", source: "youtube", youtubeId: "abc", url: null, mime: null, width: null, height: null }))).toBe("youtube");
    expect(stageFor(card({ kind: "video", source: "upload", mime: "video/mp4" }))).toBe("video");
    expect(stageFor(card({ kind: "song", source: "upload", mime: "audio/m4a" }))).toBe("song");
    // A youtube row missing its id, and an upload missing its URL, don't play.
    expect(stageFor(card({ kind: "video", source: "youtube", youtubeId: null, url: null, mime: null, width: null, height: null }))).toBeNull();
    expect(stageFor(card({ kind: "song", source: "upload", url: null }))).toBeNull();
  });

  it("card label falls back through title, caption, byline", () => {
    const named = card({ title: "Golden hour" });
    const captioned = card({ caption: "look at this" });
    const plain = card({ by: { slug: "alex", name: "Alex", theme: "us" } });
    expect(cardLabel(named)).toBe("Golden hour");
    expect(cardLabel(captioned)).toBe("look at this");
    expect(cardLabel(plain)).toBe("Alex's photo");
  });
});
