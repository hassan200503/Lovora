import { BRAND } from "@lovora/domain";

/**
 * The invitation travels as a written message, not a bare link: the partner's
 * first sight of Lovora is usually a chat-app preview, and an unexplained
 * one-time link reads like phishing. Pure helpers, so the wording is tested
 * and the share component stays thin.
 */
export function inviteMessage(worldName: string | null | undefined, url: string): string {
  const world = worldName && worldName.trim() ? ` "${worldName.trim()}"` : "";
  return [
    `You're invited to${world} — our private world on ${BRAND.name}.`,
    "It opens only for you, works once, and expires in 7 days:",
    url,
  ].join("\n");
}

/** WhatsApp's click-to-chat composer: the message arrives pre-filled. */
export function whatsappShareUrl(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}
