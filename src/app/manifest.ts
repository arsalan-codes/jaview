import type { MetadataRoute } from "next";

import { site } from "@/config/site";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: site.name,
    short_name: "جاویو",
    description: site.description,
    start_url: "/",
    scope: "/",
    display: "standalone",
    dir: "rtl",
    lang: "fa",
    background_color: "#101F2A",
    theme_color: "#12314F",
    categories: ["business", "lifestyle"],
    icons: [
      {
        src: "/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        // Android's native launch splash = background_color + the 512
        // "any" icon + the app name. This tile is the wordmark on the
        // same #101F2A navy, so the OS splash reads as the entry of the
        // Jaview logo-motion instead of the «ب» mark (which stays the
        // launcher icon via the maskable variant and the favicons).
        src: "/splash-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        // Safe-zone variant: the mark stays inside the launcher's mask.
        src: "/icon-512-maskable.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
