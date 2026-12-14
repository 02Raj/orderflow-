import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  distDir: process.env.NEXT_DIST_DIR || ".next",
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "ik.imagekit.io", pathname: "/jxydeskzlm/table-to-kitchen.webp" },
      { protocol: "https", hostname: "ik.imagekit.io", pathname: "/jxydeskzlm/cafe-before-service.webp" },
      { protocol: "https", hostname: "ik.imagekit.io", pathname: "/jxydeskzlm/blog/**" },
      // Blog topic covers uploaded at the ImageKit root (see src/lib/blog.ts).
      { protocol: "https", hostname: "ik.imagekit.io", pathname: "/jxydeskzlm/AaJz*.jpg" },
    ],
  },
  allowedDevOrigins: ["127.0.0.1", "localhost"],
  serverExternalPackages: ["@electric-sql/pglite", "pg", "bcryptjs", "stripe"],
  outputFileTracingIncludes: {
    "/api/**/*": ["./src/server/database/*.sql"],
    "/api/[...path]": ["./src/server/database/*.sql"],
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
        ],
      },
    ];
  },
  async rewrites() {
    return [{ source: "/backend/:path*", destination: "/api/:path*" }];
  },
};

export default nextConfig;
