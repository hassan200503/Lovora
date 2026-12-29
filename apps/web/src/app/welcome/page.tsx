import Link from "next/link";
import { redirect } from "next/navigation";
import type { CSSProperties, ReactNode } from "react";
import { BRAND, THEME_OPTIONS } from "@lovora/domain";
import { getCtx } from "@/lib/context";
import { googleConfigured } from "@/lib/auth/google";
import { authBackdropStart } from "@/lib/auth/backdrop";
import { startWorld } from "@/lib/actions/onboarding";
import { TOPICS, TOPIC_KEYS } from "@/lib/trends/topics";
import { Field, RecoveryForm } from "@/components/ui/forms";
import { AuthDivider, GoogleButton } from "@/components/auth/google-button";
import { PasswordInput } from "@/components/ui/password-input";
import { AuthStage } from "@/components/auth/auth-stage";
import { AuthTopbar } from "@/components/auth/auth-topbar";
import { IconArrowRight, IconCheck, IconLock } from "@/components/icons";

export const metadata = { title: "Begin" };

const STEPS = [
  ["01", "You", "One profile, your name, your colours."],
  ["02", "Your world", "A private place for your story together."],
  ["03", "Your curiosities", "The ideas your discoveries grow from."],
] as const;

function Section({ number, title, copy, children }: { number: string; title: string; copy?: string; children: ReactNode }) {
  return (
    <section className="auth-section">
      <div className="auth-section-head">
        <span className="auth-section-n" aria-hidden>
          {number}
        </span>
        <div className="min-w-0">
          <h3 className="auth-section-title">{title}</h3>
          {copy && <p className="auth-section-copy">{copy}</p>}
        </div>
        <span className="auth-section-rule" aria-hidden />
      </div>
      <div className="auth-section-body">{children}</div>
    </section>
  );
}

export default async function WelcomePage() {
  if (await getCtx()) redirect("/");
  const backdrop = authBackdropStart();

  return (
    <AuthStage initialIndex={backdrop.index} initialNext={backdrop.next} variant="welcome">
      <AuthTopbar mode="welcome" />
      <main className="auth-main auth-main--welcome">
        <div className="auth-welcome-grid">
          <aside className="auth-aside">
            <p className="auth-eyebrow auth-rise" style={{ "--auth-delay": "60ms" } as CSSProperties}>
              <span className="auth-eyebrow-rule" aria-hidden />
              Begin · your first page
            </p>
            <h1 className="auth-welcome-title font-lux auth-rise" style={{ "--auth-delay": "140ms" } as CSSProperties}>
              A world that belongs to <em>just the two of you.</em>
            </h1>
            <p className="auth-lede auth-rise" style={{ "--auth-delay": "230ms" } as CSSProperties}>
              One profile each. One private place for your story. Choose the ideas you want to see, and your discoveries will follow them.
            </p>

            <ol className="auth-journey auth-rise" style={{ "--auth-delay": "320ms" } as CSSProperties}>
              {STEPS.map(([number, title, text]) => (
                <li key={number}>
                  <span className="auth-journey-n font-lux">{number}</span>
                  <span className="min-w-0">
                    <span className="auth-journey-title">{title}</span>
                    <span className="auth-journey-copy">{text}</span>
                  </span>
                </li>
              ))}
            </ol>

            <div className="auth-aside-note auth-rise" style={{ "--auth-delay": "400ms" } as CSSProperties}>
              <IconLock size={15} aria-hidden />
              <p>
                After this page you&apos;ll receive one private invitation link for your partner. They choose their own name, colour and interests
                — nobody else can join.
              </p>
            </div>

            <p className="auth-aside-signin auth-rise" style={{ "--auth-delay": "460ms" } as CSSProperties}>
              Already have a world?
              <Link href="/login" className="auth-text-link auth-text-link--sm">
                Sign in <IconArrowRight size={13} />
              </Link>
            </p>
          </aside>

          <section className="auth-form-zone auth-form-zone--wide auth-rise" style={{ "--auth-delay": "220ms" } as CSSProperties} aria-labelledby="welcome-form-title">
            <div className="auth-panel auth-panel--form">
              <header className="auth-panel-head auth-panel-head--welcome">
                <div className="min-w-0">
                  <p className="auth-kicker">Create your world</p>
                  <h2 id="welcome-form-title" className="auth-panel-title font-lux">
                    The first page.
                  </h2>
                  <p className="auth-panel-sub">A name, a colour, a password — and it exists.</p>
                </div>
                <span className="auth-panel-meta">≈ 2 min</span>
              </header>

              {googleConfigured() && (
                <div className="auth-google">
                  <GoogleButton href="/api/auth/google/start?intent=signup" label="Sign up with Google" />
                  <p className="auth-google-note">Google confirms your email. You&apos;ll name your world next.</p>
                  <AuthDivider label="or start with email" />
                </div>
              )}

              <RecoveryForm action={startWorld} continueHref="/api/auth/continue?next=%2Fwelcome%2Finvite" submit="Create our world" submitClass="btn-gold auth-submit" className="auth-form-sections">
                <Section number="01" title="You" copy="The name and address your person will know.">
                  <div className="auth-field-grid">
                    <Field label="Your name" name="displayName">
                      <input id="displayName" name="displayName" required autoComplete="name" placeholder="What should we call you?" className="field auth-input" />
                    </Field>
                    <Field label="Email" name="email" hint="(used to sign in)">
                      <input id="email" name="email" type="email" required autoComplete="email" inputMode="email" placeholder="you@example.com" className="field auth-input" />
                    </Field>
                  </div>
                </Section>

                <Section number="02" title="Your shared world" copy="The small facts this place is built on.">
                  <div className="auth-field-grid">
                    <Field label="What do you call your shared world?" name="relationshipName">
                      <input id="relationshipName" name="relationshipName" required defaultValue={BRAND.defaultSpaceName} className="field auth-input" />
                    </Field>
                    <Field label="The day it all began" name="startedOn" hint="(optional)">
                      <input id="startedOn" name="startedOn" type="date" className="field auth-input" />
                    </Field>
                  </div>
                  <fieldset className="auth-fieldset">
                    <legend className="auth-label">Choose your colour</legend>
                    <div className="auth-theme-grid">
                      {THEME_OPTIONS.map((theme) => (
                        <label key={theme.value} className="auth-theme">
                          <input type="radio" name="theme" value={theme.value} defaultChecked={theme.value === "us"} className="sr-only" />
                          <span className="auth-theme-swatch" data-world={theme.value} aria-hidden />
                          <span className="min-w-0">
                            <span className="auth-theme-title">{theme.label}</span>
                            <span className="auth-theme-copy">{theme.description}</span>
                          </span>
                          <span className="auth-theme-check" aria-hidden>
                            <IconCheck size={11} />
                          </span>
                        </label>
                      ))}
                    </div>
                  </fieldset>
                </Section>

                <Section number="03" title="What you're curious about" copy="Pick at least one. This shapes your For You feed and today's discovery.">
                  <fieldset>
                    <legend className="sr-only">Interests</legend>
                    <div className="auth-interest-grid">
                      {TOPIC_KEYS.map((topic) => (
                        <label key={topic} className="auth-interest">
                          <input type="checkbox" name="topic" value={topic} className="sr-only" />
                          <span className="auth-interest-box" aria-hidden>
                            <IconCheck size={12} />
                          </span>
                          <span className="min-w-0">
                            <span className="auth-interest-title">
                              <span aria-hidden>{TOPICS[topic].emoji}</span> {TOPICS[topic].label}
                            </span>
                            <span className="auth-interest-copy">{TOPICS[topic].blurb}</span>
                          </span>
                        </label>
                      ))}
                    </div>
                  </fieldset>
                </Section>

                <Section number="04" title="Keep it safe" copy="Ten characters or more. A recovery code comes next.">
                  <div className="auth-field-grid">
                    <Field label="Password" name="password" hint="(10+ characters)">
                      <PasswordInput id="password" name="password" minLength={10} className="auth-password" />
                    </Field>
                    <Field label="Confirm password" name="confirm">
                      <PasswordInput id="confirm" name="confirm" minLength={10} className="auth-password" />
                    </Field>
                  </div>
                  <label className="auth-consent">
                    <input type="checkbox" name="ageConfirmed" required className="mt-0.5 size-4 shrink-0 accent-[#e2c794]" />
                    <span>
                      I confirm I am 18 or older, and I agree to the{" "}
                      <Link href="/terms" target="_blank" rel="noopener" className="auth-inline-link">
                        Terms
                      </Link>{" "}
                      and{" "}
                      <Link href="/privacy" target="_blank" rel="noopener" className="auth-inline-link">
                        Privacy Policy
                      </Link>
                      .
                    </span>
                  </label>
                </Section>
              </RecoveryForm>

              <p className="auth-footnote">
                <IconLock size={12} aria-hidden /> No card · no ads · no strangers · your world, your keys.
              </p>
            </div>
          </section>
        </div>
      </main>
    </AuthStage>
  );
}
