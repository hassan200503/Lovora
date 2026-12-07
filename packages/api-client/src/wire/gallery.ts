/**
 * The shared gallery (`GET /api/gallery`, `GET /api/gallery/stats`,
 * `GET /api/gallery/[id]`).
 *
 * Types mirror exactly what `apps/web/src/lib/media/queries.ts` serializes —
 * the `MediaCard` the web's own gallery renders. Reads are keyset-paginated
 * (newest first); the opaque `nextCursor` travels back as `cursor`. Safe to
 * import from any runtime.
 */

export type GalleryCard = {
  id: string;
  kind: "photo" | "video" | "song";
  source: "upload" | "youtube";
  youtubeId: string | null;
  /** Live-shelf provenance (movies/music/shorts/animation/news) or null. */
  collection: string | null;
  title: string | null;
  artist: string | null;
  caption: string | null;
  takenOn: string | null;
  createdAt: string;
  width: number | null;
  height: number | null;
  durationSec: number | null;
  mime: string | null;
  by: { slug: string; name: string; theme: string };
  /** Signed read URL; falls back to the full photo for uploads without a thumb. */
  thumbUrl: string | null;
  /** Signed read URL of the full file; null for YouTube items. */
  url: string | null;
  /** One emoji per person, keyed by member slug. */
  reactions: Record<string, string>;
  comments: number;
  /** Posted by my person after I last opened the gallery. */
  isNew: boolean;
};

export type GalleryPage = {
  items: GalleryCard[];
  /** Opaque keyset cursor; null means the shelf has no more pages. */
  nextCursor: string | null;
};

export type GalleryStats = {
  total: number;
  photos: number;
  videos: number;
  songs: number;
  uploads: number;
  youtube: number;
  /** What was saved from each live shelf; paste-a-link additions have no shelf. */
  shelves: Record<string, number>;
  latestAt: string | null;
  unseen: number;
};

export type GalleryComment = {
  id: string;
  body: string;
  createdAt: string;
  personId: string;
  slug: string;
  name: string;
  mine: boolean;
};

/** `GET /api/gallery/[id]` — one card with its comments, for the viewer. */
export type GalleryItemDetail = {
  item: GalleryCard;
  comments: GalleryComment[];
};
