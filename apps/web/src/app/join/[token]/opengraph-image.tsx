import { ImageResponse } from "next/og";
import { BRAND } from "@lovora/domain";
import { getDb } from "@/lib/db/client";
import { lookupInviteCard, type InviteCard } from "@/lib/join/invite-card";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = `${BRAND.name} \u2014 a private world for two`;

/** Per-token ISR: a card is immutable for the token's life, so a crawler stampede pays the DB once an hour. */
export const revalidate = 3600;

/**
 * The card a chat app renders when an invite link is shared — the invite
 * loop's real advertisement. Carries the world and host into the image so
 * the preview sells the invitation before the link is tapped; falls back to
 * the brand card when the token isn't live, so a stale share never looks
 * broken. The bundled default font is used because satori cannot read the
 * self-hosted woff2 files.
 */
export default async function Image({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  let invite: InviteCard | null = null;
  try {
    invite = await lookupInviteCard(await getDb(), token);
  } catch {
    // A DB hiccup degrades to the brand card — a share preview must never 500.
  }
  const hostFirst = invite ? invite.hostName.split(" ")[0] : null;
  const title = invite ? invite.relationshipName : BRAND.tagline;
  const titleSize = title.length > 24 ? 68 : 88;
  const daysLeft = invite ? Math.max(1, Math.ceil((invite.expiresAt.getTime() - Date.now()) / 86_400_000)) : 0;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 68,
          backgroundColor: "#07060a",
          color: "#f7efe1",
          backgroundImage: "linear-gradient(135deg, #07060a 0%, #191326 62%, #07060a 100%)",
          borderTop: "6px solid #e2c794",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ fontSize: 32, fontWeight: 700, letterSpacing: "10px", color: "#e7c98d" }}>{BRAND.name.toUpperCase()}</div>
          <div style={{ fontSize: 26, color: "rgba(255,255,255,0.55)" }}>{BRAND.tagline}</div>
        </div>

        <div style={{ display: "flex", flexDirection: "column" }}>
          {invite ? (
            <div style={{ fontSize: 26, letterSpacing: "4px", color: "#e7c98d", marginBottom: 26 }}>{"YOU'RE INVITED INTO"}</div>
          ) : (
            <div style={{ fontSize: 26, letterSpacing: "4px", color: "#e7c98d", marginBottom: 26 }}>{"THIS LINK ISN'T LIVE"}</div>
          )}
          <div style={{ fontSize: titleSize, fontWeight: 700, lineHeight: 1.05 }}>{title}</div>
          <div style={{ fontSize: 30, color: "rgba(255,255,255,0.65)", marginTop: 26 }}>
            {hostFirst
              ? `${hostFirst} made you a one-time link into this world.`
              : "Ask your person for a fresh one \u2014 each link works just once."}
          </div>
        </div>

        {invite && (
          <div style={{ display: "flex", alignItems: "center", gap: 24 }}>
            <div style={{ fontSize: 26, fontWeight: 700, color: "#07060a", backgroundColor: "#e2c794", padding: "12px 28px", borderRadius: 999 }}>
              Works once
            </div>
            <div style={{ fontSize: 26, color: "rgba(255,255,255,0.55)" }}>{`Expires in ${daysLeft} day${daysLeft === 1 ? "" : "s"}`}</div>
          </div>
        )}
      </div>
    ),
    size,
  );
}
