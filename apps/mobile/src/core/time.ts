/**
 * Time rendering for the native surfaces, framework-free.
 *
 * The web formats on the server with Intl; the app formats on-device with the
 * user's locale. These helpers are the single place where that happens.
 */

/** "8h ago", "just now", "3d ago" — partner presence and receipts. */
export function fromNow(iso: string, now: number): string {
  const then = Date.parse(iso);
  if (!Number.isFinite(then)) return "";
  const seconds = Math.max(0, Math.round((now - then) / 1000));
  if (seconds < 60) return "just now";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  return `${days}d ago`;
}

/** "10:42" or, for anything older than today, "Jun 1 · 10:42". */
export function messageStamp(iso: string, now: number): string {
  const when = new Date(iso);
  if (Number.isNaN(when.getTime())) return "";
  const time = `${String(when.getHours()).padStart(2, "0")}:${String(when.getMinutes()).padStart(2, "0")}`;
  const sameDay =
    when.getFullYear() === new Date(now).getFullYear() &&
    when.getMonth() === new Date(now).getMonth() &&
    when.getDate() === new Date(now).getDate();
  if (sameDay) return time;
  const month = when.toLocaleString("en", { month: "short" });
  return `${month} ${when.getDate()} · ${time}`;
}

/** "June 1" from a YYYY-MM-DD day key — the daily question's dateline. */
export function prettyDay(ymd: string, now: number): string {
  // A day key is a calendar date, not an instant: parse and format it in UTC
  // so a UTC+5:30 device doesn't render June 1st as May 31st.
  const when = new Date(`${ymd}T00:00:00Z`);
  if (Number.isNaN(when.getTime())) return ymd;
  return when.toLocaleDateString("en", { month: "long", day: "numeric", timeZone: "UTC" });
}
