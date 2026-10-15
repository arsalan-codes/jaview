import { MapPinned, MessageCircle, ShieldCheck } from "lucide-react";

import { cn } from "@/lib/utils";

/**
 * Hero trust chips — three real platform guarantees, not marketing fluff:
 * listings are reviewed before publishing, the maps are live, and users
 * talk to consultants directly in-app.
 */
const CHIPS = [
  { icon: ShieldCheck, label: "آگهی‌های بازبینی‌شده" },
  { icon: MapPinned, label: "نقشهٔ تعاملی و سه‌بعدی" },
  { icon: MessageCircle, label: "گفت‌وگوی مستقیم با مشاور" },
] as const;

export function TrustChips({
  tone = "on-dark",
  className,
}: {
  tone?: "on-dark" | "on-light";
  className?: string;
}) {
  return (
    <ul
      className={cn(
        "flex flex-wrap items-center justify-center gap-2 sm:gap-3",
        className,
      )}
    >
      {CHIPS.map(({ icon: Icon, label }) => (
        <li
          key={label}
          className={cn(
            "inline-flex items-center gap-2 rounded-full px-3.5 py-2 text-xs font-medium backdrop-blur-md sm:text-sm",
            tone === "on-dark"
              ? "border border-white/15 bg-white/10 text-white/90"
              : "border border-border-soft bg-surface text-muted",
          )}
        >
          <Icon
            className={cn(
              "size-4 shrink-0",
              tone === "on-dark"
                ? "text-accent-300"
                : "text-accent-600 dark:text-accent-400",
            )}
            aria-hidden="true"
          />
          {label}
        </li>
      ))}
    </ul>
  );
}
