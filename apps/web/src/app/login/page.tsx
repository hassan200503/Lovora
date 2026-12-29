import Link from "next/link";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import type { CSSProperties } from "react";
import { getCtx } from "@/lib/context";
import { BRAND } from "@lovora/domain";
import { googleConfigured } from "@/lib/auth/google";
import { authBackdropStart } from "@/lib/auth/backdrop";
import { pick, parseVerse, VERSE_COOKIE, VERSES } from "@/lib/journey/verses";
import { RememberLines } from "@/components/home/remember";
import { AuthStage } from "@/components/auth/auth-stage";
import { AuthTopbar } from "@/components/auth/auth-topbar";
import { IconArrowRight, IconEyeOff, IconLink, IconLock } from "@/components/icons";
import { LoginForm } from "./login-form";

export const metadata = { title: "Sign in" };

const NOTICES: Record<string, string> = {
  "google-cancelled": "Google sign-in was cancelled. You can try again or use your email.",
  "google-unavailable": "Google sign-in is not set up on this deployment yet. Use your email and password.",
  "google-state": "That Google sign-in expired before it finished. Please try again.",
  "google-failed": "Google sign-in could not be completed. Please try again.",
  "google-linked": "That Google account cannot sign in here. Try another account or your password.",
};

const ASSURANCES = [
  { Icon: IconLock, label: "Two seats only" },
  { Icon: IconEyeOff, label: "No feed · no ads" },
  { Icon: IconLink, label: "Signed media links" },
] as const;

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  if (await getCtx()) redirect("/");
  const { next, error } = await searchParams;
  const notice = typeof error === "string" ? NOTICES[error] : undefined;
  const verse = pick(VERSES, (await cookies()).get(VERSE_COOKIE)?.value);
  const backdrop = authBackdropStart();
  let i = 0;
  return (
    <AuthStage initialIndex={backdrop.index} initialNext={backdrop.next} variant="login">
      <AuthTopbar mode="login" />
      <main className="auth-main auth-main--login">
        <div className="auth-login-grid">
          <section className="auth-copy" aria-labelledby="login-title">
            <p className="auth-eyebrow auth-rise" style={{ "--auth-delay": "80ms" } as CSSProperties}>
              <span className="auth-eyebrow-rule" aria-hidden />
              A private world for two
            </p>
            <h1 id="login-title" className="verse auth-verse font-lux">
              {parseVerse(verse.text).map((part, p) =>
                part.t.split(/(\s+)/).map((w, k) =>
                  /^\s+$/.test(w) ? (
                    <span key={`${p}-${k}`}> </span>
                  ) : w ? (
                    <span key={`${p}-${k}`} className={`w ${part.em ? "gold-shimmer italic" : ""}`} style={{ "--i": i++ } as CSSProperties}>
                      {w}
                    </span>
                  ) : null,
                ),
              )}
            </h1>
            <p className="auth-lede auth-rise" style={{ "--auth-delay": "240ms" } as CSSProperties}>
              {BRAND.tagline} One room, one door, and no one else can knock. Your photos, calls and late-night letters stay exactly where you left them.
            </p>
            <ul className="auth-assurances auth-rise" style={{ "--auth-delay": "340ms" } as CSSProperties}>
              {ASSURANCES.map(({ Icon, label }) => (
                <li key={label}>
                  <Icon size={13} aria-hidden />
                  {label}
                </li>
              ))}
            </ul>
            <div className="auth-inline-links auth-rise" style={{ "--auth-delay": "420ms" } as CSSProperties}>
              <Link href="/welcome" className="auth-text-link">
                Create your private world <IconArrowRight size={14} />
              </Link>
              <span aria-hidden className="auth-link-dot" />
              <Link href="/recover" className="auth-muted-link">
                Recover an account
              </Link>
            </div>
          </section>

          <div className="auth-form-zone auth-rise" style={{ "--auth-delay": "260ms" } as CSSProperties}>
            <LoginForm next={typeof next === "string" ? next : "/"} notice={notice} googleEnabled={googleConfigured()} />
          </div>
        </div>
      </main>
      <RememberLines cookies={{ [VERSE_COOKIE]: verse.remember }} />
    </AuthStage>
  );
}
