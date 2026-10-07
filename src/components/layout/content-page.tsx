import type { ReactNode } from "react";

import { site } from "@/config/site";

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
      <div className="prose-fa space-y-4 text-sm leading-8 text-foreground/90">
        {children}
      </div>
      <p className="mt-10 text-center text-xs text-muted">
        {site.name} — {site.email} — {site.phone}
      </p>
    </div>
  );
}
