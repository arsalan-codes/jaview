import { ArrowLeft } from "lucide-react";
import Link from "next/link";

import { cn } from "@/lib/utils";

/**
 * Standard section heading (RTL).
 *
 * Two layouts, matching the reference system:
 *  - `align="split"`  — title right, "view all" link left (listing rails)
 *  - `align="center"` — eyebrow + title + subtitle stacked and centered
 *                       (marketing sections: stats, compare, plans, CTA)
 */
export function SectionHeading({
  eyebrow,
  title,
  subtitle,
  actionHref,
  actionLabel = "مشاهده همه",
  align = "split",
  className,
  titleClassName,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  actionHref?: string;
  actionLabel?: string;
  align?: "split" | "center";
  className?: string;
  titleClassName?: string;
}) {
  if (align === "center") {
    return (
      <div className={cn("flex flex-col items-center text-center", className)}>
        {eyebrow ? <span className="eyebrow mb-4">{eyebrow}</span> : null}
        <h2
          className={cn(
            "max-w-3xl font-display text-2xl font-black leading-tight text-foreground sm:text-3xl",
            titleClassName,
          )}
        >
          {title}
        </h2>
        {subtitle ? (
          <p className="mt-3 max-w-2xl text-sm leading-7 text-muted sm:text-base">
            {subtitle}
          </p>
        ) : null}
        {actionHref ? (
          <Link
            href={actionHref}
            className="mt-5 inline-flex items-center gap-1 text-sm font-semibold text-secondary transition-colors hover:text-secondary/80"
          >
            {actionLabel}
            <ArrowLeft className="size-4" aria-hidden="true" />
          </Link>
        ) : null}
      </div>
    );
  }

  return (
    <div
      className={cn(
        "flex items-end justify-between gap-4",
        className,
      )}
    >
      <div>
        {eyebrow ? <span className="eyebrow mb-3">{eyebrow}</span> : null}
        <h2
          className={cn(
            "font-display text-lg font-black text-foreground sm:text-xl",
            titleClassName,
          )}
        >
          {title}
        </h2>
        {subtitle ? (
          <p className="mt-1 text-xs text-muted sm:text-sm">{subtitle}</p>
        ) : null}
      </div>
      {actionHref ? (
        <Link
          href={actionHref}
          className="inline-flex shrink-0 items-center gap-1 text-sm font-medium text-secondary transition-colors hover:text-secondary/80"
        >
          {actionLabel}
          <ArrowLeft className="size-4" aria-hidden="true" />
        </Link>
      ) : null}
    </div>
  );
}
