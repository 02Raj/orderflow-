import type { MetadataRoute } from "next";
import { BLOG_UPDATED_AT, blogPath, blogPosts } from "@/lib/blog";
import { restaurantLanguageAlternates, restaurantMarketPath, restaurantMarkets } from "@/lib/restaurant-markets";
import { SITE_URL } from "@/lib/site";

type Entry = MetadataRoute.Sitemap[number];

// Bump when the marketing or legal copy changes meaningfully.
const PAGES_UPDATED_AT = "2026-12-07";

const page = (path: string, priority: number, changeFrequency: Entry["changeFrequency"], lastModified = PAGES_UPDATED_AT): Entry => ({
  url: `${SITE_URL}${path}`,
  lastModified,
  changeFrequency,
  priority,
});

export default function sitemap(): MetadataRoute.Sitemap {
  const restaurantAlternates = { languages: restaurantLanguageAlternates };
  const restaurantPagesUpdatedAt = "2026-12-15";
  return [
    { ...page("/", 1.0, "weekly", restaurantPagesUpdatedAt), alternates: restaurantAlternates },
    ...restaurantMarkets.map(({ slug }) => ({
      ...page(restaurantMarketPath(slug), 0.9, "monthly", restaurantPagesUpdatedAt),
      alternates: restaurantAlternates,
    })),
    page("/blog", 0.9, "weekly", BLOG_UPDATED_AT),
    page("/demo", 0.9, "monthly"),
    ...blogPosts.map((post) => page(blogPath(post.slug), 0.8, "monthly", post.updatedAt)),
    page("/help", 0.7, "monthly"),
    ...["/privacy", "/terms", "/dpa", "/security"].map((path) => page(path, 0.3, "yearly")),
  ];
}
