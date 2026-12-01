import type { NextConfig } from "next";

/**
 * `output: "standalone"` is only needed for the Docker image (multi-stage
 * build copying .next/standalone). Vercel builds with its own adapter, and
 * locally it would break `next start` — so it is enabled only when the
 * Docker build sets DOCKER_BUILD=1.
 */
const config: NextConfig = {
  poweredByHeader: false,
  ...(process.env.DOCKER_BUILD === "1" ? { output: "standalone" as const } : {}),
  experimental: {
    optimizePackageImports: ["lucide-react"],
  },
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "images.unsplash.com" },
      { protocol: "https", hostname: "picsum.photos" },
      { protocol: "https", hostname: "fastly.picsum.photos" },
      { protocol: "https", hostname: "images.pexels.com" },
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
  outputFileTracingIncludes: {
    "/credits": ["./public/uploads/photos/credits.json"],
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
          {
            // Keep CSP in Report-Only until nonce/hash support is verified
            // against MapLibre, the PWA and static/dynamic rendering behavior.
            key: "Content-Security-Policy-Report-Only",
            value: [
              "default-src 'self'",
              "img-src 'self' data: blob: https:",
              "script-src 'self' 'unsafe-inline'",
              "style-src 'self' 'unsafe-inline'",
              "font-src 'self' data:",
              "connect-src 'self' https: wss:",
              "worker-src 'self' blob:",
              "frame-ancestors 'self'",
              "base-uri 'self'",
              "form-action 'self'",
              "object-src 'none'",
              "report-uri /api/csp-report",
            ].join("; "),
          },
        ],
      },
      {
        // Never cache authenticated API responses at the CDN edge.
        source: "/api/:path*",
        headers: [{ key: "Cache-Control", value: "no-store" }],
      },
      // Do not define a blanket /uploads cache policy: proxy rewrites private
      // models to /api/files, whose per-object headers control private caching.
    ];
  },
};

export default config;
