import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/site-url";

/** Runtime-rendered so APP_URL is read per request, not baked in at build time. */
export const revalidate = 3600;

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/" },
    sitemap: `${siteUrl()}/sitemap.xml`,
  };
}
