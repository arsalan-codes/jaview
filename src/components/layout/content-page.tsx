import type { ReactNode } from "react";

import { site } from "@/config/site";
import { toPersianDigits } from "@/lib/format";

/**
 * Shared shell for simple content pages.
 *
 * Header follows the reference rhythm: eyebrow pill → heavy heading →
 * muted subtitle, all centered.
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
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 sm:py-16">
      <header className="mb-9 text-center">
        {eyebrow ? <span className="eyebrow mb-4">{eyebrow}</span> : null}
        <h1 className="font-display text-2xl font-black leading-tight text-foreground sm:text-4xl">
          {title}
        </h1>
        {subtitle ? (
          <p className="mx-auto mt-3 max-w-2xl text-sm leading-7 text-muted sm:text-base">
            {subtitle}
          </p>
        ) : null}
      </header>
      {/* The prose column is capped at ~75 characters per line (the
          readability standard): at the container's full 848px the
          about page's paragraphs ran 104–126 characters per line. */}
      <div className="prose-fa mx-auto max-w-xl space-y-4 text-sm leading-8 text-foreground/90">
        {children}
      </div>
      <p className="mx-auto mt-10 max-w-xl text-center text-xs text-muted">
        {site.name} · <span dir="ltr">{toPersianDigits(site.phone)}</span> ·{" "}
        <span dir="ltr">{site.email}</span>
      </p>
    </div>
  );
}
