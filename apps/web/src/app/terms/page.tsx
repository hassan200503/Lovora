import type { Metadata } from "next";
import Link from "next/link";
import { BRAND } from "@lovora/domain";

export const metadata: Metadata = {
  title: "Terms of Service",
  description: `The terms that govern the use of ${BRAND.name}.`,
  robots: { index: true, follow: true },
};

const SECTIONS: { heading: string; body: string[] }[] = [
  {
    heading: "1. Who this is for",
    body: [
      `${BRAND.name} is a private space for two people in a relationship. You must be at least 18 years old to create an account, and we ask everyone to confirm this when they sign up.`,
      "One account is one person. Each partner signs up with their own email and password, joined through a private invitation.",
    ],
  },
  {
    heading: "2. Your account",
    body: [
      "You are responsible for keeping your password and recovery code safe. Your recovery code is shown once — store it somewhere safe before leaving the screen.",
      "Do not share your invitation link with anyone except your partner. An invitation link can only be used once.",
    ],
  },
  {
    heading: "3. Your content",
    body: [
      "Everything you and your partner write, upload or create in your world belongs to you. We treat it as private to your couple and we do not sell it or use it to train models.",
      "You keep full responsibility for the content you share with each other. Do not upload anything illegal, or content involving people who have not consented.",
    ],
  },
  {
    heading: "4. Acceptable use",
    body: [
      "The app must not be used to harass, stalk or abuse anyone — including your partner. Automated scraping, resale of access, and attempts to break the app's security are not allowed.",
      "We may suspend accounts that put other people, our infrastructure, or the service at risk.",
    ],
  },
  {
    heading: "5. Data, export and deletion",
    body: [
      "You can export everything your couple has created at any time from Settings, and you can delete your account from Settings → Privacy. Deletion removes your personal details and schedules your shared world's content for permanent removal after a 30-day grace period, in case you change your mind.",
      "For the details of what we store and for how long, see the Privacy Policy.",
    ],
  },
  {
    heading: "6. Availability and changes",
    body: [
      "We work hard to keep the service available, but we cannot promise it will never be interrupted. Features may change as the product grows.",
      "If these terms change materially, we will say so in the app before the change takes effect.",
    ],
  },
  {
    heading: "7. Liability",
    body: [
      "The service is provided as-is, to the extent permitted by law. Nothing here limits liability that cannot be limited by law.",
    ],
  },
];

export default function TermsPage() {
  return (
    <main className="min-h-dvh bg-[#07060a] px-5 py-14 text-white/80">
      <article className="mx-auto max-w-2xl">
        <p className="eyebrow-lux text-[#e7c98d]">{BRAND.name}</p>
        <h1 className="font-lux mt-3 text-4xl tracking-tight text-[#f7efe1]">Terms of Service</h1>
        <p className="mt-3 text-sm text-white/45">Last updated: January 2025</p>
        <div className="mt-10 space-y-8">
          {SECTIONS.map((s) => (
            <section key={s.heading}>
              <h2 className="text-lg font-semibold text-white/95">{s.heading}</h2>
              <div className="mt-2 space-y-3 text-sm leading-relaxed">
                {s.body.map((p, i) => (
                  <p key={i}>{p}</p>
                ))}
              </div>
            </section>
          ))}
        </div>
        <p className="mt-12 text-sm">
          <Link href="/" className="text-[#e2c794] underline-offset-4 hover:underline">
            Back to {BRAND.name}
          </Link>
        </p>
      </article>
    </main>
  );
}
