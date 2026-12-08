import Link from "next/link";
import { BRAND } from "@lovora/domain";
import { IconArrowRight, IconLock, Monogram } from "@/components/icons";

/** The quiet chrome above the sign-in cinema: brand, privacy, one way across. */
export function AuthTopbar({ mode }: { mode: "login" | "welcome" }) {
  return (
    <header className="auth-topbar">
      <Link href="/" className="auth-brand">
        <Monogram size={30} />
        <span className="auth-brand-copy">
          <span className="auth-brand-word">{BRAND.name.toUpperCase()}</span>
          <span className="auth-brand-tag">{BRAND.tagline}</span>
        </span>
      </Link>
      <div className="auth-topbar-side">
        <span className="auth-topbar-meta">
          <IconLock size={12} aria-hidden /> Private by design
        </span>
        {mode === "login" ? (
          <Link href="/welcome" className="auth-topbar-link">
            Begin your world <IconArrowRight size={14} />
          </Link>
        ) : (
          <Link href="/login" className="auth-topbar-link">
            Sign in <IconArrowRight size={14} />
          </Link>
        )}
      </div>
    </header>
  );
}
