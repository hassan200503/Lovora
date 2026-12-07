import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { Analytics } from "@vercel/analytics/next";
import { Providers } from "@/components/providers";
import { Nav } from "@/components/nav";
import { MeProvider } from "@/components/me-context";
import { PulseProvider } from "@/components/pulse";
import { CallProvider } from "@/components/call/call-provider";
import { RoomProvider } from "@/components/together/room-provider";
import { ReachPrompt, ServiceWorker } from "@/components/push";
import { getCtx } from "@/lib/context";
import { BRAND } from "@lovora/domain";
import { siteUrl } from "@/lib/site-url";
import { baseDark, baseLight } from "@lovora/ui-tokens";
import "./globals.css";

// Self-hosted under the SIL Open Font License 1.1 (see ./LICENSE) so builds
// never depend on fonts.googleapis.com reachability.
const inter = localFont({ src: "../fonts/inter-latin.woff2", variable: "--font-inter", display: "swap", weight: "100 900" });
const fraunces = localFont({ src: "../fonts/fraunces-latin.woff2", variable: "--font-fraunces", display: "swap", weight: "100 900" });
const cormorant = localFont({
  src: [
    { path: "../fonts/cormorant-latin.woff2", weight: "300 700", style: "normal" },
    { path: "../fonts/cormorant-latin-italic.woff2", weight: "300 700", style: "italic" },
  ],
  variable: "--font-cormorant",
  display: "swap",
});
const jetbrains = localFont({ src: "../fonts/jetbrains-latin.woff2", variable: "--font-jetbrains", display: "swap", weight: "100 800" });

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: { default: BRAND.name, template: `%s · ${BRAND.name}` },
  description: BRAND.description,
  robots: { index: false, follow: false },
  openGraph: {
    type: "website",
    siteName: BRAND.name,
    title: BRAND.name,
    description: BRAND.description,
    images: [{ url: "/media/og-lovora.jpg", width: 1200, height: 630, alt: `${BRAND.name} — a private world for two` }],
  },
  twitter: { card: "summary_large_image", title: BRAND.name, description: BRAND.description, images: ["/media/og-lovora.jpg"] },
  appleWebApp: { capable: true, title: BRAND.name, statusBarStyle: "black-translucent" },
  icons: { apple: "/apple-touch-icon.png" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: baseLight.bg },
    { media: "(prefers-color-scheme: dark)", color: baseDark.bg },
  ],
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const ctx = await getCtx();
  const pick = (p: NonNullable<typeof ctx>["me"]) => ({ id: p.id, slug: p.slug, displayName: p.displayName, theme: p.theme, avatarUrl: p.avatarUrl });
  const me = ctx ? pick(ctx.me) : null;
  const members = ctx ? ctx.members.map(pick) : [];
  return (
    <html lang="en" className={`${inter.variable} ${fraunces.variable} ${cormorant.variable} ${jetbrains.variable} h-full`}>
      <body className="min-h-full flex flex-col">
        <Providers>
          <MeProvider me={me} members={members}>
            {ctx ? (
              <PulseProvider>
                <CallProvider>
                  <RoomProvider>
                    <a
                      href="#main"
                      className="sr-only z-[100] rounded-full bg-surface px-4 py-2 text-sm font-semibold shadow-[var(--shadow-pop)] focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
                    >
                      Skip to content
                    </a>
                    <Nav />
                    <main
                      id="main"
                      className="flex-1 pb-[calc(var(--space-mobile-nav)+env(safe-area-inset-bottom)+0.75rem)] md:pb-0 md:pl-[var(--space-rail-compact)] xl:pl-[var(--space-rail)]"
                    >
                      {children}
                    </main>
                    <ServiceWorker />
                    {ctx.partner && <ReachPrompt partnerName={ctx.partner.displayName.split(" ")[0]} />}
                  </RoomProvider>
                </CallProvider>
              </PulseProvider>
            ) : (
              <main className="flex-1">{children}</main>
            )}
          </MeProvider>
        </Providers>
        <Analytics />
      </body>
    </html>
  );
}
