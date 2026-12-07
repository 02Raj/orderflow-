import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

// Private app screens and per-table / per-venue QR token pages must never be indexed.
const disallow = ["/api/", "/backend/", "/app/", "/admin/", "/m/", "/pickup/"];

// AI crawlers get their own group so they are explicitly welcome on public marketing,
// blog and help pages. A crawler with its own group ignores "*", so repeat the disallows.
const AI_CRAWLERS = ["GPTBot", "PerplexityBot", "ClaudeBot", "Google-Extended"];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: "*", allow: "/", disallow },
      { userAgent: AI_CRAWLERS, allow: ["/", "/blog/", "/help", "/demo", "/llms.txt"], disallow },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
