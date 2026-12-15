import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

// Exclude app screens and per-table / per-venue QR token routes from crawling.
const disallow = ["/api/", "/backend/", "/app$", "/app/", "/admin$", "/admin/", "/m/", "/pickup/", "/pickup-display$", "/kitchen$"];

// AI crawlers get their own group so they are explicitly welcome on public marketing,
// blog and help pages. A crawler with its own group ignores "*", so repeat the disallows.
const AI_CRAWLERS = ["OAI-SearchBot", "Claude-SearchBot", "PerplexityBot", "GPTBot", "ClaudeBot", "Google-Extended"];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: "*", allow: "/", disallow },
      { userAgent: AI_CRAWLERS, allow: "/", disallow },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
