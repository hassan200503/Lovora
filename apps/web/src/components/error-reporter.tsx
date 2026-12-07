"use client";

import { useEffect } from "react";
import { reportClientError } from "@/components/report-client-error";

const seen = new Set<string>();
const MAX_PER_SESSION = 10;

/**
 * Catches what React boundaries can't: promise rejections and errors outside
 * render. Dedupes by message and caps per session so one repeating bug can't
 * flood the events table.
 */
export function ErrorReporter() {
  useEffect(() => {
    const onRejection = (ev: PromiseRejectionEvent) => {
      const key = String(ev.reason instanceof Error ? ev.reason.message : ev.reason).slice(0, 200);
      if (seen.size >= MAX_PER_SESSION || seen.has(key)) return;
      seen.add(key);
      reportClientError(ev.reason instanceof Error ? ev.reason : new Error(`unhandledrejection: ${key}`));
    };
    const onError = (ev: ErrorEvent) => {
      const key = (ev.message ?? "").slice(0, 200);
      if (!key || seen.size >= MAX_PER_SESSION || seen.has(key)) return;
      seen.add(key);
      reportClientError(ev.error ?? new Error(key));
    };
    window.addEventListener("unhandledrejection", onRejection);
    window.addEventListener("error", onError);
    return () => {
      window.removeEventListener("unhandledrejection", onRejection);
      window.removeEventListener("error", onError);
    };
  }, []);
  return null;
}
