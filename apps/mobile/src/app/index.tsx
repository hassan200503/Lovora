import { useEffect, useState } from "react";
import { useRouter } from "expo-router";
import { client } from "../core/client";
import { clearSession, loadSession, saveSession } from "../core/secure-session";
import { isSessionFresh } from "../core/session";
import { SplashView } from "../ui/wordmark";

type GateState = "checking" | "signed-in" | "signed-out";

/**
 * The gate. Loads the stored session; fresh means straight in, stale means
 * one silent sliding-window refresh, dead means the sign-in screen. The
 * splash covers the whole check.
 */
export default function Gate() {
  const router = useRouter();
  const [state, setState] = useState<GateState>("checking");

  useEffect(() => {
    let alive = true;
    void (async () => {
      const stored = await loadSession();
      if (!alive) return;
      if (stored && isSessionFresh(stored, Date.now())) {
        setState("signed-in");
        return;
      }
      if (!stored) {
        setState("signed-out");
        return;
      }
      // Slide the window: a still-valid token is exchanged for a fresh one.
      // A dead token is discarded — the server would reject it anyway.
      try {
        const fresh = await client.auth.refresh();
        if (!alive) return;
        await saveSession(fresh);
        setState("signed-in");
      } catch {
        if (!alive) return;
        await clearSession();
        setState("signed-out");
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (state === "signed-in") router.replace("/(app)/home");
    else if (state === "signed-out") router.replace("/sign-in");
  }, [state, router]);

  return <SplashView />;
}
