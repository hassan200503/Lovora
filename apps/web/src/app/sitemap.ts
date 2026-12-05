import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/site-url";

/** The public, indexable surfaces. Everything else in the app is noindex by default. */
/** Runtime-rendered so APP_URL is read per request, not baked in at build time. */
export const revalidate = 3600;

export default function sitemap(): MetadataRoute.Sitemap {
  const base = siteUrl();
  return [
    { url: `${base}/`, changeFrequency: "weekly", priority: 1 },
    { url: `${base}/couples`, changeFrequency: "monthly", priority: 0.9 },
    { url: `${base}/privacy`, changeFrequency: "yearly", priority: 0.3 },
    { url: `${base}/terms`, changeFrequency: "yearly", priority: 0.3 },
  ];
}
