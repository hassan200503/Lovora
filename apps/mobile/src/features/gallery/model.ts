/**
 * The gallery's pure state — no React, no network.
 *
 * The screen folds pages into a list the way the web's keyset pagination
 * behaves: newest first, opaque cursors, an explicit end. Appends skip cards
 * already held so a slow next-page reply racing a refresh can never
 * duplicate a cell, and appends after `end` are ignored. The same model
 * serves every filter — switching filters resets the shelf but keeps the
 * stats strip alive.
 */
import type { GalleryCard, GalleryPage, GalleryStats } from "@lovora/api-client";

/** The gallery's shelf filters — the web's kind tabs. */
export type GalleryFilter = "all" | "photo" | "video" | "song";

export type GalleryModel = {
  filter: GalleryFilter;
  /** Newest first, deduped by id. */
  items: GalleryCard[];
  /** The server's next-page cursor; null once `end`. */
  cursor: string | null;
  /** True when the server said there is no next page. */
  end: boolean;
  stats: GalleryStats | null;
};

export function emptyGallery(filter: GalleryFilter = "all"): GalleryModel {
  return { filter, items: [], cursor: null, end: false, stats: null };
}

/**
 * Fold one page in place of the list (refresh, filter switch, first load).
 * Order is preserved — the server paginates newest first and a refresh may
 * legally interleave new posts between held cards.
 */
export function replacePage(model: GalleryModel, page: GalleryPage): GalleryModel {
  const seen = new Set<string>();
  const items: GalleryCard[] = [];
  for (const card of page.items) {
    if (seen.has(card.id)) continue;
    seen.add(card.id);
    items.push(card);
  }
  return { ...model, items, cursor: page.nextCursor, end: page.nextCursor === null };
}

/**
 * Fold one page onto the tail. Cards the shelf already holds (a refresh
 * landed between the request and the reply) are skipped, never duplicated
 * and never reordered.
 */
export function appendPage(model: GalleryModel, page: GalleryPage): GalleryModel {
  if (model.end) return model;
  const seen = new Set(model.items.map((card) => card.id));
  const items = model.items.slice();
  for (const card of page.items) {
    if (seen.has(card.id)) continue;
    seen.add(card.id);
    items.push(card);
  }
  return { ...model, items, cursor: page.nextCursor, end: page.nextCursor === null };
}

export function withStats(model: GalleryModel, stats: GalleryStats): GalleryModel {
  return { ...model, stats };
}

/** Switching shelves starts a fresh page walk; the stats strip survives. */
export function switchFilter(model: GalleryModel, filter: GalleryFilter): GalleryModel {
  if (model.filter === filter) return model;
  return { ...emptyGallery(filter), stats: model.stats };
}

/** The viewer's photo pager walks only the photo cards currently held. */
export function photosOf(items: GalleryCard[]): GalleryCard[] {
  return items.filter((card) => card.kind === "photo");
}

export type ViewerStage = "photo" | "youtube" | "video" | "song";

/**
 * Which stage plays a card. Photos page full-screen; YouTube items play in
 * the official embed; uploads play from their signed URL — video in the
 * native player, songs and voice notes through the audio stage. A card with
 * neither a video id nor a file URL has nothing to play here.
 */
export function stageFor(card: GalleryCard): ViewerStage | null {
  if (card.kind === "photo") return "photo";
  if (card.source === "youtube") return card.youtubeId ? "youtube" : null;
  if (card.kind === "video") return card.url ? "video" : null;
  if (card.kind === "song") return card.url ? "song" : null;
  return null;
}

/** Card headline for the viewer: title, caption, then the byline. */
export function cardLabel(card: GalleryCard): string {
  return card.title || card.caption || `${card.by.name}'s ${card.kind}`;
}
