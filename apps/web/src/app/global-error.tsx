"use client";

import { useEffect } from "react";
import { reportClientError } from "@/components/report-client-error";

/**
 * The last boundary: renders when even the root layout failed, so it ships
 * its own minimal styles and cannot rely on the app's CSS. Still reports —
 * these are the crashes users remember. The digest rides along so the
 * events-table row and the Sentry mirror group with the server-side
 * onRequestError event for the same failure.
 */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    reportClientError(error, error.digest ? { digest: error.digest } : {});
  }, [error]);
  return (
    <html lang="en">
      <body
        style={{
          fontFamily: "system-ui, sans-serif",
          background: "#0c0a09",
          color: "#f5f5f4",
          display: "grid",
          placeItems: "center",
          minHeight: "100dvh",
          textAlign: "center",
          padding: "1.5rem",
          margin: 0,
        }}
      >
        <div>
          <p style={{ fontSize: "2.5rem", margin: 0 }} aria-hidden>
            🌧️
          </p>
          <h1 style={{ fontSize: "1.35rem", margin: "1rem 0 0.5rem" }}>Something went quiet for a moment.</h1>
          <p style={{ color: "#a8a29e", margin: "0 0 1.5rem" }}>Your memories and saved discoveries are safe.</p>
          <button
            onClick={reset}
            style={{
              background: "#f5f5f4",
              color: "#0c0a09",
              border: 0,
              borderRadius: "999px",
              padding: "0.6rem 1.4rem",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Try again
          </button>
        </div>
      </body>
    </html>
  );
}
