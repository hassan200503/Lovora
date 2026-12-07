import { useCallback, useEffect, useRef, useState } from "react";
import { LovoraNetworkError, LovoraUnauthorizedError } from "@lovora/api-client";
import { client } from "../../core/client";
import {
  appendPage,
  emptyGallery,
  replacePage,
  switchFilter,
  withStats,
  type GalleryFilter,
  type GalleryModel,
} from "./model";

/**
 * The gallery's data loop. Reads only: the first page and the stats strip
 * ride one open (both plain GETs), further pages walk the server's keyset
 * cursor, and a pull-to-refresh re-opens the current shelf. A slow next-page
 * reply racing a refresh can never duplicate a cell — the folds own that.
 */
export type GalleryError = { message: string; unauthorized: boolean } | null;

export function useGallery(opts: { onUnauthorized?: () => void } = {}) {
  const [model, setModel] = useState<GalleryModel>(() => emptyGallery());
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<GalleryError>(null);
  const openBusy = useRef(false);
  const moreBusy = useRef(false);
  const onUnauthorized = useRef(opts.onUnauthorized);
  useEffect(() => {
    onUnauthorized.current = opts.onUnauthorized;
  }, [opts.onUnauthorized]);

  const toError = (err: unknown): GalleryError => {
    if (err instanceof LovoraUnauthorizedError) {
      onUnauthorized.current?.();
      return { message: "Your session ended. Sign in again.", unauthorized: true };
    }
    if (err instanceof LovoraNetworkError) return { message: "You appear to be offline.", unauthorized: false };
    return { message: "The gallery didn't load. Pull to refresh.", unauthorized: false };
  };

  /**
   * Open (or re-open) a shelf. The held list stays visible while a refresh
   * runs; a filter switch resets it first so the old shelf never flashes
   * under the new one.
   */
  const open = useCallback(async (filter: GalleryFilter, opts?: { refresh?: boolean }) => {
    if (openBusy.current) return;
    openBusy.current = true;
    if (opts?.refresh) setRefreshing(true);
    else setLoading(true);
    setModel((m) => (m.filter === filter ? m : switchFilter(m, filter)));
    try {
      const [page, stats] = await Promise.all([
        client.gallery.page({ kind: filter === "all" ? null : filter }),
        client.gallery.stats(),
      ]);
      setModel((m) => withStats(replacePage({ ...m, filter }, page), stats));
      setError(null);
    } catch (err) {
      setError(toError(err));
    } finally {
      openBusy.current = false;
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  /** Walk one more keyset page. A failed page keeps the grid and stays quiet — the next reach retries. */
  const more = useCallback(async () => {
    if (moreBusy.current || openBusy.current) return;
    if (model.end || model.cursor === null) return;
    moreBusy.current = true;
    setLoadingMore(true);
    try {
      const page = await client.gallery.page({
        kind: model.filter === "all" ? null : model.filter,
        cursor: model.cursor,
      });
      setModel((m) => appendPage(m, page));
    } catch {
      // The shelf simply stops growing this pass; scrolling again retries.
    } finally {
      moreBusy.current = false;
      setLoadingMore(false);
    }
  }, [model.cursor, model.end, model.filter]);

  return { model, loading, refreshing, loadingMore, error, open, more };
}
