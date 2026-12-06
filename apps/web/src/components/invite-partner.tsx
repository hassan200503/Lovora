"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { BRAND } from "@lovora/domain";
import { createPartnerInvite, revokePartnerInvite } from "@/lib/actions/personal";
import { inviteMessage, whatsappShareUrl } from "@/lib/invites/share";

/** Fired once a usable invite link exists; the welcome checklist listens. */
export const INVITE_CREATED_EVENT = "lovora:invite-created";

/**
 * Partners are invited with a bearer link that exists in clear only in this
 * reply. Creating another link revokes the previous one. The link is shared
 * as a written message — native share sheet where the OS provides one,
 * WhatsApp's composer otherwise — because a bare token link gives the
 * partner no reason to trust it.
 */
/** UTC-pinned so the server render and the client agree on the date. */
function expiryDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en", { timeZone: "UTC", month: "short", day: "numeric" });
}

export function InvitePartner({ worldName, pendingExpiresAt }: { worldName?: string; pendingExpiresAt?: string | null }) {
  const [state, create, pending] = useActionState(createPartnerInvite, null);
  const [revokedPath, setRevokedPath] = useState<string | null>(null);
  const [copying, startCopy] = useTransition();
  const announced = useRef<string | null>(null);
  // A token is unique, so a later create wins over an earlier revoke without
  // needing to reset state from an effect.
  const path = state?.invitePath && state.invitePath !== revokedPath ? state.invitePath : null;

  useEffect(() => {
    if (path && announced.current !== path) {
      announced.current = path;
      window.dispatchEvent(new Event(INVITE_CREATED_EVENT));
    }
  }, [path]);

  // The absolute URL is built at interaction time — browser-only, never
  // during render — so SSR and hydration never touch window, and a share
  // sheet that awaits still works because the URL is recomputed per event.
  function absoluteUrl(): string | null {
    if (!path || typeof window === "undefined") return null;
    return new URL(path, window.location.origin).toString();
  }

  async function share() {
    const url = absoluteUrl();
    if (!url) return;
    const message = inviteMessage(worldName, url);
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title: BRAND.name, text: message, url });
        return;
      } catch (error) {
        // Closing the sheet is not a failure to share.
        if (error instanceof DOMException && error.name === "AbortError") return;
        // A rejected sheet has burned the user activation, so window.open would
        // be popup-blocked; navigate instead — wa.me opens its composer.
        window.location.assign(whatsappShareUrl(message));
        return;
      }
    }
    window.open(whatsappShareUrl(message), "_blank", "noopener,noreferrer");
  }

  function whatsapp() {
    const url = absoluteUrl();
    if (!url) return;
    window.open(whatsappShareUrl(inviteMessage(worldName, url)), "_blank", "noopener,noreferrer");
  }

  function copy() {
    const url = absoluteUrl();
    if (!url) return;
    startCopy(async () => {
      try {
        await navigator.clipboard.writeText(url);
      } catch {
        window.prompt("Copy your invitation link", url);
      }
    });
  }

  return (
    <div className="mt-4 space-y-3">
      {path ? (
        <>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input readOnly value={path} aria-label="Invitation link" className="field flex-1 font-mono text-xs" onFocus={(e) => e.currentTarget.select()} />
            <button type="button" onClick={share} className="btn justify-center">
              Send the invite
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" onClick={whatsapp} className="btn btn-ghost">
              WhatsApp
            </button>
            <button type="button" onClick={copy} disabled={copying} className="btn btn-ghost">
              {copying ? "Copying…" : "Copy invite link"}
            </button>
            <form action={create}>
              <button className="btn btn-ghost" disabled={pending}>
                {pending ? "Creating…" : "Create a new link"}
              </button>
            </form>
            <form
              action={async () => {
                await revokePartnerInvite();
                setRevokedPath(path);
              }}
            >
              <button className="text-xs text-muted underline underline-offset-4 hover:text-red-600">Revoke this link</button>
            </form>
          </div>
        </>
      ) : (
        <>
          {pendingExpiresAt && (
            <p role="status" className="text-sm leading-relaxed text-muted">
              Your invitation is still waiting for your partner — it expires {expiryDate(pendingExpiresAt)}. The link was shown only once, so if it was lost, create a fresh one below; the
              old link stops working the moment you do.
            </p>
          )}
          <form action={create}>
            <button className="btn" disabled={pending}>
              {pending ? "Creating…" : pendingExpiresAt ? "Create a fresh link" : "Create invite link"}
            </button>
          </form>
        </>
      )}
      {state?.error && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{state.error}</p>}
      {revokedPath && !path && <p role="status" className="text-sm text-muted">The old link no longer works. Create a new one whenever you&apos;re ready.</p>}
      <p className="text-xs leading-relaxed text-muted">
        This link can be used once, by one person, and expires after 7 days. Deleting it or creating another link stops it working immediately. Only its fingerprint is stored — keep the
        link somewhere private until your partner joins.
      </p>
    </div>
  );
}
