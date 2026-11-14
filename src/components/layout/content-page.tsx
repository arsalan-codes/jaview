import type { ReactNode } from "react";

import { PageHero } from "@/components/layout/page-hero";
import { site } from "@/config/site";
import { toPersianDigits } from "@/lib/format";

/**
 * Shared shell for simple content pages.
 *
 * The header is the shared `PageHero` panel — one container, one
 * clearance below the fixed navbar, one radius, one type scale — and
 * the body is a centred prose column (capped at ~75 characters per
 * line, the readability standard).
 */
export function ContentPage({
  eyebrow,
  title,
  subtitle,
  children,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  children: ReactNode;
}) {
  return (
    <div className="pb-16">
      <PageHero eyebrow={eyebrow} title={title} subtitle={subtitle} />

      <section className="mx-auto w-full max-w-7xl px-4 pt-10 sm:px-6 sm:pt-12 lg:px-8">
        {/* The prose column is capped at ~75 characters per line (the
            readability standard): at the container's full 848px the
            about page's paragraphs ran 104–126 characters per line. */}
        <div className="mx-auto max-w-xl space-y-4 text-sm leading-8 text-foreground/90">
          {children}
        </div>
        <p className="mx-auto mt-10 max-w-xl text-center text-xs text-muted">
          {site.name} · <span dir="ltr">{toPersianDigits(site.phone)}</span> ·{" "}
          <span dir="ltr">{site.email}</span>
        </p>
      </section>
    </div>
  );
}
