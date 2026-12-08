"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { login } from "@/lib/actions/auth";
import { BRAND } from "@lovora/domain";
import { AuthDivider, GoogleButton } from "@/components/auth/google-button";
import { IconAlert, IconArrowRight, IconEye, IconEyeOff, IconLock, IconSpinner, Monogram } from "@/components/icons";

export function LoginForm({ next, googleEnabled, notice }: { next: string; googleEnabled: boolean; notice?: string }) {
  const [show, setShow] = useState(false);
  const [state, action, pending] = useActionState(login, null);
  return (
    <div className="auth-panel auth-panel--login">
      <div className="auth-panel-head">
        <div className="min-w-0">
          <p className="auth-kicker">Step inside</p>
          <h2 className="auth-panel-title font-lux">Welcome back.</h2>
          <p className="auth-panel-sub">Your space with the person you chose.</p>
        </div>
        <span className="auth-seal" aria-hidden>
          <Monogram size={22} />
        </span>
      </div>

      {notice && (
        <p role="alert" className="auth-notice auth-notice--warn">
          <IconAlert size={17} className="mt-0.5 shrink-0" />
          {notice}
        </p>
      )}

      {googleEnabled && (
        <div className="mt-6">
          <GoogleButton href={`/api/auth/google/start?intent=signin&next=${encodeURIComponent(next)}`} />
          <AuthDivider />
        </div>
      )}

      <form action={action} className={`auth-form ${googleEnabled ? "" : "mt-6"}`}>
        <input type="hidden" name="next" value={next} />
        <div className="auth-field">
          <label htmlFor="email" className="auth-label">
            Email
          </label>
          <input id="email" name="email" type="email" autoComplete="email" inputMode="email" required placeholder="you@example.com" className="field auth-input" />
        </div>
        <div className="auth-field">
          <div className="auth-label-row">
            <label htmlFor="password" className="auth-label">
              Password
            </label>
            <Link href="/recover" className="auth-mini-link">
              Forgot?
            </Link>
          </div>
          <div className="relative">
            <input id="password" name="password" type={show ? "text" : "password"} autoComplete="current-password" required placeholder="Your password" className="field auth-input pr-14" />
            <button
              type="button"
              onClick={() => setShow((value) => !value)}
              className="auth-eye"
              aria-label={show ? "Hide password" : "Show password"}
              aria-pressed={show}
            >
              {show ? <IconEyeOff size={18} /> : <IconEye size={18} />}
            </button>
          </div>
        </div>
        {state?.error && (
          <p role="alert" className="auth-notice auth-notice--error">
            <IconAlert size={17} className="mt-0.5 shrink-0" />
            {state.error}
          </p>
        )}
        <button className="btn-gold auth-submit" disabled={pending}>
          {pending ? <IconSpinner size={17} /> : null}
          <span>{pending ? `Opening ${BRAND.name}…` : "Enter"}</span>
          {!pending && <IconArrowRight size={17} />}
        </button>
      </form>

      <p className="auth-footnote">
        <IconLock size={12} aria-hidden /> Private by design — no ads, no public feed.
      </p>
    </div>
  );
}
