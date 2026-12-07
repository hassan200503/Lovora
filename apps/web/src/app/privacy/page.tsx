import type { Metadata } from "next";
import Link from "next/link";
import { BRAND } from "@lovora/domain";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: `What ${BRAND.name} stores, why, and how to leave with your data.`,
  robots: { index: true, follow: true },
};

const SECTIONS: { heading: string; body: string[] }[] = [
  {
    heading: "The short version",
    body: [
      `${BRAND.name} keeps your couple's data in a private space that only the two of you can reach. We collect the minimum needed to run the app: your account details, the content you create together, and technical logs.`,
      "We do not sell your data. We do not run advertising trackers. We do not use your private content to train AI models.",
    ],
  },
  {
    heading: "What we store",
    body: [
      "Account: your name, email, a hashed password (or your Google account id, if you sign up with Google), your colour theme, interests, and the consents you have given.",
      "Your world: journal entries, chat messages, rituals, quizzes, photos and other media you and your partner create, plus the metadata needed to show them (dates, captions, who added what).",
      "Technical: security logs such as sign-in attempts, session records, and error logs. These contain identifiers, never the contents of your private messages.",
    ],
  },
  {
    heading: "Photos and files",
    body: [
      "Photos are compressed by your browser before upload and stored privately; access requires a signed-in session in your couple. We do not extract or publish photo metadata such as location tags.",
    ],
  },
  {
    heading: "AI features",
    body: [
      "Some features can use AI (research, quizzes, learning). If you add your own model API key in Settings, requests go from our server to your chosen provider using your key and your provider's terms apply. Usage is metered per couple and shown to you.",
      "We do not retain model outputs beyond what you save in your world.",
    ],
  },
  {
    heading: "Who can see your data",
    body: [
      "Only the two members of your couple (and, for running the service, a strictly limited set of authenticated infrastructure paths). Public profile pages show only the name and theme you choose — nothing else.",
      "Service operators can access data only to keep the service running, to respond to support requests you send us, or where the law requires it.",
    ],
  },
  {
    heading: "Export and deletion",
    body: [
      "Export: download a machine-readable copy of your couple's data from Settings at any time.",
      "Deletion: deleting your account removes your personal details immediately and schedules the couple's shared content for permanent deletion 30 days later. If only one partner deletes, the shared world remains for the other partner with that person's contributions marked as removed.",
      "Security logs are kept for a short retention window for fraud and abuse prevention, then deleted.",
    ],
  },
  {
    heading: "Contact",
    body: ["Questions or requests about your data: use the in-app support address or the contact on the public site. We answer privacy requests within 30 days."],
  },
];

export default function PrivacyPage() {
  return (
    <main className="min-h-dvh bg-[#07060a] px-5 py-14 text-white/80">
      <article className="mx-auto max-w-2xl">
        <p className="eyebrow-lux text-[#e7c98d]">{BRAND.name}</p>
        <h1 className="font-lux mt-3 text-4xl tracking-tight text-[#f7efe1]">Privacy Policy</h1>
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
        <p className="mt-12 flex gap-6 text-sm">
          <Link href="/" className="text-[#e2c794] underline-offset-4 hover:underline">
            Back to {BRAND.name}
          </Link>
          <Link href="/terms" className="text-[#e2c794] underline-offset-4 hover:underline">
            Terms of Service
          </Link>
        </p>
      </article>
    </main>
  );
}
