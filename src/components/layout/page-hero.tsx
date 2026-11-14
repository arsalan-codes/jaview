import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

/**
 * Standard page header — the single definition of how a public page
 * introduces itself.
 *
 * Before this component every page improvised its own header: some
 * pages ran a square band straight into the fixed navbar (no
 * clearance, no radius), others used a narrower container, and the
 * vertical padding ranged from `py-6` to `py-16`. That inconsistency
 * is exactly what the design system forbids.
 *
 * The rules this component enforces:
 *
 *  - **One container** — `max-w-7xl` with the standard gutters
 *    (`px-4 sm:px-6 lg:px-8`), the same as every other page-level
 *    section on the site.
 *  - **One clearance** — the panel always starts a clear step below
 *    the fixed header instead of touching it.
 *  - **One radius** — `rounded-2xl` (the design system's "hero
 *    highlight" radius) on the panel; inner cards keep `rounded-card`.
 *  - **One type scale** — eyebrow pill → `text-h1` title → muted
 *    subtitle, centered by default.
 *
 * `tone="dark"` renders the deep navy band surface (the `.band` scope
 * flips the theme tokens so `text-foreground`, `text-muted` and
 * `.eyebrow` stay legible in both themes); `tone="light"` renders a
 * raised surface card.
 */
export function PageHero({
  eyebrow,
  icon,
  title,
  subtitle,
  tone = "light",
  align = "center",
  actions,
  children,
  className,
  panelClassName,
}: {
  eyebrow?: string;
  /** Icon rendered inside the eyebrow pill. */
  icon?: ReactNode;
  title: string;
  subtitle?: ReactNode;
  tone?: "light" | "dark";
  align?: "center" | "start";
  /** Buttons/links rendered under the subtitle. */
  actions?: ReactNode;
  /** Extra content inside the panel (cards, tabs, forms). */
  children?: ReactNode;
  className?: string;
  panelClassName?: string;
}) {
  const dark = tone === "dark";

  return (
    <section
      className={cn(
        "mx-auto w-full max-w-7xl px-4 pt-6 sm:px-6 sm:pt-8 lg:px-8",
        className,
      )}
    >
      <div
        className={cn(
          "relative overflow-hidden rounded-2xl",
          dark
            ? "band"
            : "border border-border-soft bg-surface shadow-card",
          panelClassName,
        )}
      >
        {dark ? (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-32 right-1/2 h-72 w-[42rem] translate-x-1/2 rounded-full bg-accent-600/25 blur-3xl"
          />
        ) : null}

        <div
          className={cn(
            "relative px-5 py-8 sm:px-8 sm:py-10 lg:px-12",
            align === "center" ? "text-center" : "text-start",
          )}
        >
          {eyebrow ? (
            <span className="eyebrow">
              {icon}
              {eyebrow}
            </span>
          ) : null}

          <h1
            className={cn(
              "mt-4 font-display text-h1 font-black text-balance text-foreground",
              align === "center" ? "mx-auto max-w-3xl" : "max-w-3xl",
            )}
          >
            {title}
          </h1>

          {subtitle ? (
            <p
              className={cn(
                "mt-3 max-w-2xl text-sm leading-7 text-muted sm:text-base",
                align === "center" ? "mx-auto" : "",
              )}
            >
              {subtitle}
            </p>
          ) : null}

          {actions ? (
            <div
              className={cn(
                "mt-7 flex flex-wrap items-center gap-3",
                align === "center" ? "justify-center" : "",
              )}
            >
              {actions}
            </div>
          ) : null}

          {children}
        </div>
      </div>
    </section>
  );
}
