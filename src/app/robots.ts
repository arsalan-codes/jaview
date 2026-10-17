import type { MetadataRoute } from "next";

import { getBaseUrl } from "@/config/site";

export default function robots(): MetadataRoute.Robots {
  const baseUrl = getBaseUrl();

  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        // Auth pages (/login, /register, …) are deliberately NOT
        // disallowed here: a robots.txt disallow prevents crawling, so
        // crawlers would never see their `noindex` metadata. Those
        // pages close themselves with `robots: { index: false }`.
        disallow: ["/dashboard", "/admin", "/api"],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
