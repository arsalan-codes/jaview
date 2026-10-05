import { ArrowLeft } from "lucide-react";
import Link from "next/link";

import { cn } from "@/lib/utils";

/**
 * Standard section heading — title right, "view all" link left
 * (matches the reference mockup, RTL).
 */
export function SectionHeading({
  title,
  subtitle,
  actionHref,
  actionLabel = "مشاهده همه",
  className,
}: {
  title: string;
  subtitle?: string;
  actionHref?: string;
  actionLabel?: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex items-end justify-between gap-4",
        className,
      )}
    >
      <div>
        <h2 className="font-display text-lg font-extrabold text-foreground sm:text-xl">
          {title}
        </h2>
        {subtitle ? (
          <p className="mt-1 text-xs text-muted">{subtitle}</p>
        ) : null}
      </div>
      {actionHref ? (
        <Link
          href={actionHref}
          className="inline-flex shrink-0 items-center gap-1 text-sm font-medium text-accent-600 transition-colors hover:text-accent-700"
        >
          {actionLabel}
          <ArrowLeft className="size-4" aria-hidden="true" />
        </Link>
      ) : null}
    </div>
  );
}
