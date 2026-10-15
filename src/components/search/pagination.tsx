import { ChevronRight, ChevronLeft } from "lucide-react";
import Link from "next/link";

import { cn } from "@/lib/utils";
import { toPersianDigits } from "@/lib/format";

/**
 * Accessible pagination (server-rendered links).
 */
export function Pagination({
  page,
  totalPages,
  baseUrl,
}: {
  page: number;
  totalPages: number;
  baseUrl: string;
}) {
  if (totalPages <= 1) return null;

  const pages = buildPageList(page, totalPages);

  function hrefFor(target: number): string {
    const url = new URL(baseUrl, "http://placeholder");
    if (target > 1) url.searchParams.set("page", String(target));
    return `${url.pathname}${url.search}`;
  }

  return (
    <nav
      className="mt-8 flex flex-wrap items-center justify-center gap-1"
      aria-label="صفحه‌بندی"
    >
      <Link
        href={hrefFor(Math.max(1, page - 1))}
        aria-label="صفحه قبل"
        aria-disabled={page <= 1}
        tabIndex={page <= 1 ? -1 : undefined}
        className={cn(
          "flex size-11 items-center justify-center rounded-md border border-border-soft bg-surface text-foreground transition-colors",
          page <= 1 && "pointer-events-none opacity-40",
        )}
      >
        <ChevronRight className="size-4" aria-hidden="true" />
      </Link>

      {pages.map((item, index) =>
        item === "…" ? (
          <span
            key={`ellipsis-${index}`}
            className="px-1 text-muted"
            aria-hidden="true"
          >
            …
          </span>
        ) : (
          <Link
            key={item}
            href={hrefFor(item)}
            aria-label={`صفحه ${toPersianDigits(item)}`}
            aria-current={item === page ? "page" : undefined}
            className={cn(
              "flex size-11 items-center justify-center rounded-md border text-sm font-medium transition-colors",
              item === page
                ? "border-accent-600 bg-accent-600 text-white"
                : "border-border-soft bg-surface text-foreground hover:bg-primary-container",
            )}
          >
            {toPersianDigits(item)}
          </Link>
        ),
      )}

      <Link
        href={hrefFor(Math.min(totalPages, page + 1))}
        aria-label="صفحه بعد"
        aria-disabled={page >= totalPages}
        tabIndex={page >= totalPages ? -1 : undefined}
        className={cn(
          "flex size-11 items-center justify-center rounded-md border border-border-soft bg-surface text-foreground transition-colors",
          page >= totalPages && "pointer-events-none opacity-40",
        )}
      >
        <ChevronLeft className="size-4" aria-hidden="true" />
      </Link>
    </nav>
  );
}

function buildPageList(
  current: number,
  total: number,
): Array<number | "…"> {
  if (total <= 7) {
    return Array.from({ length: total }, (_, index) => index + 1);
  }

  const pages: Array<number | "…"> = [1];
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);

  if (start > 2) pages.push("…");
  for (let page = start; page <= end; page += 1) pages.push(page);
  if (end < total - 1) pages.push("…");
  pages.push(total);

  return pages;
}
