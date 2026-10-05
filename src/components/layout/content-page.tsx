import type { ReactNode } from "react";

import { site } from "@/config/site";

/**
 * Shared shell for simple content pages.
 */
export function ContentPage({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
}) {
  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <header className="mb-8 text-center">
        <h1 className="text-2xl font-extrabold text-foreground sm:text-3xl">
          {title}
        </h1>
        {subtitle ? (
          <p className="mt-2 text-sm text-muted">{subtitle}</p>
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
