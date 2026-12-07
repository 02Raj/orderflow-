import type { MetadataRoute } from "next";
import { blogPath, blogPosts } from "@/lib/blog";
import { SITE_URL } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  return ["", "/blog", "/help", "/privacy", "/terms", "/dpa", "/security", ...blogPosts.map(({ slug }) => blogPath(slug))]
    .map((path) => ({ url: `${SITE_URL}${path}` }));
}
