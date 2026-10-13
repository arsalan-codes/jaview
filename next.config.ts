import type { NextConfig } from "next";

/**
 * `output: "standalone"` is only needed for the Docker image (multi-stage
 * build copying .next/standalone). Vercel builds with its own adapter, and
 * locally it would break `next start` — so it is enabled only when the
 * Docker build sets DOCKER_BUILD=1.
 */
const config: NextConfig = {
  ...(process.env.DOCKER_BUILD === "1" ? { output: "standalone" as const } : {}),
  experimental: {
    // Compile lucide's per-icon imports to direct module imports — the app
    // imports icons in ~30 files; this keeps them tree-shaken and the
    // client bundle lean.
    optimizePackageImports: ["lucide-react"],
  },
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "images.unsplash.com" },
      { protocol: "https", hostname: "picsum.photos" },
      { protocol: "https", hostname: "fastly.picsum.photos" },
      { protocol: "https", hostname: "images.pexels.com" },
      // Object storage (S3 / Cloudflare R2) when configured — the host is
      // only known at deploy time, so it comes from the environment.
      ...(process.env.STORAGE_PUBLIC_URL
        ? [
            {
              protocol: "https" as const,
              hostname: new URL(process.env.STORAGE_PUBLIC_URL).hostname,
            },
          ]
        : []),
    ],
  },
  // The credits page reads this generated file at request time with
  // readFileSync; the trace must carry it into the serverless bundle
  // (public/ assets are served by the CDN, not present in the lambda FS).
  outputFileTracingIncludes: {
    "/credits": ["./public/uploads/photos/credits.json"],
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          // SAMEORIGIN (not DENY): the PWA entry splash (/pwa-start.html)
          // is framed by our own origin; cross-origin framing stays blocked.
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
        ],
      },
      {
        // Never cache authenticated API responses at the CDN edge.
        source: "/api/:path*",
        headers: [{ key: "Cache-Control", value: "no-store" }],
      },
      {
        // The file proxy serves immutable objects (unique key per upload);
        // this rule stays AFTER the /api no-store rule so it wins.
        source: "/api/files/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
      {
        // Locally-served uploads use content-stamped filenames.
        source: "/uploads/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
    ];
  },
};

export default config;
