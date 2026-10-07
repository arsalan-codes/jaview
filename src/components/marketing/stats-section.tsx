import { Building2, Eye, MapPinned, Landmark } from "lucide-react";

import { SectionHeading } from "@/components/layout/section-heading";
import { formatNumber } from "@/lib/format";
import type { PublicStats } from "@/services/stats.service";

/**
 * Stats band — every figure is read from the database at request time.
 */
const TILE =
  "flex size-12 items-center justify-center rounded-2xl bg-gradient-to-br from-accent-500 to-accent-700 text-white shadow-[0_10px_24px_-12px_rgb(37_99_235_/_0.9)] sm:size-14";

export function StatsSection({ stats }: { stats: PublicStats }) {
  const items = [
    { icon: Building2, value: stats.properties, label: "آگهی فعال" },
    { icon: MapPinned, value: stats.cities, label: "شهر پوشش‌داده‌شده" },
    { icon: Landmark, value: stats.provinces, label: "استان" },
    { icon: Eye, value: stats.views, label: "بازدید آگهی‌ها" },
  ];

  return (
    <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
      <SectionHeading
        align="center"
        eyebrow="آمار و اعتماد"
        title="املاک پلاس‌پلاس در یک نگاه"
        subtitle="این اعداد همین حالا از پایگاه داده سایت خوانده می‌شوند و با هر آگهی تازه به‌روز می‌شوند."
      />

      <dl className="mt-10 grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4">
        {items.map(({ icon: Icon, value, label }) => (
          <div
            key={label}
            className="flex flex-col items-center rounded-card border border-border-soft bg-surface px-4 py-6 text-center shadow-card transition-transform duration-[var(--motion-duration-normal)] ease-[var(--motion-easing-premium)] hover:-translate-y-1"
          >
            <span className={TILE}>
              <Icon className="size-6" aria-hidden="true" />
            </span>
            <dt className="sr-only">{label}</dt>
            <dd>
              <span className="num mt-4 block font-display text-3xl font-black text-foreground sm:text-4xl">
                {formatNumber(value, { grouping: true })}
              </span>
              {/* `dt` above already carries the term for assistive tech. */}
              <span
                aria-hidden="true"
                className="mt-1 block text-xs text-muted sm:text-sm"
              >
                {label}
              </span>
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
