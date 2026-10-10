import type { Metadata } from "next";

import { site } from "@/config/site";

/**
 * Per-page SEO metadata (brief §5): every page gets its own canonical
 * URL and an OpenGraph title/description that describe its content —
 * the root layout intentionally carries neither, so pages that skip
 * this helper fall back to Next.js defaults rather than the home page.
 */
export function pageMetadata(options: {
  /** Absolute path, e.g. "/about" — also the canonical. */
  path: string;
  title: string;
  description: string;
}): Metadata {
  return {
    alternates: { canonical: options.path },
    openGraph: {
      title: `${options.title} | ${site.name}`,
      description: options.description,
      url: options.path,
    },
  };
}
