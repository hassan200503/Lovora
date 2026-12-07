import { getCtx } from "@/lib/context";
import { BRAND } from "@lovora/domain";
import { AppChrome, type ChromeMember, type PrimaryNav } from "./shell/app-chrome";

/**
 * Six primary tabs: the two daily habits (Home's feed and question, Together's
 * chat and rituals), the shared history (Gallery) and the long arc (Our story),
 * plus Browse (the shared browser and discovery feed) and AI research (cited
 * answers to anything you ask together).
 */
export async function Nav() {
  const ctx = await getCtx();
  if (!ctx) return null;
  const primary: PrimaryNav[] = [
    { href: "/", label: "Home", icon: "home", kind: "home" },
    { href: "/together", label: "Together", icon: "together", kind: "together", badge: "messages" },
    { href: "/gallery", label: "Gallery", icon: "gallery", kind: "gallery", badge: "gallery" },
    { href: "/story", label: "Our story", icon: "story", kind: "story" },
    { href: "/discover", label: "Browse", icon: "discover", kind: "discover" },
    { href: "/research", label: "AI research", icon: "research", kind: "research" },
  ];
  const members: ChromeMember[] = ctx.members.map((m) => ({
    id: m.id,
    slug: m.slug,
    displayName: m.displayName,
    theme: m.theme,
    avatarUrl: m.avatarUrl,
  }));
  return <AppChrome brand={BRAND.name} me={members.find((m) => m.id === ctx.me.id) ?? members[0]} members={members} primary={primary} />;
}
