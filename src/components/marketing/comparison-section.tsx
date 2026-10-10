import { Check, Minus, X } from "lucide-react";

import { SectionHeading } from "@/components/layout/section-heading";
import { cn } from "@/lib/utils";

/**
 * Comparison band — "Malekano in front of the alternatives".
 *
 * The alternatives are *methods* (a paper desk, a messenger app), never a
 * named competitor, so every cell below is a claim about our own product
 * versus capabilities those methods objectively lack.
 */

type Mark = "yes" | "partial" | "no";

const ROWS: ReadonlyArray<{
  feature: string;
  us: Mark;
  desk: Mark;
  chat: Mark;
}> = [
  { feature: "جستجوی سریع با فیلترهای دقیق", us: "yes", desk: "no", chat: "no" },
  { feature: "نقشه تعاملی و سه‌بعدی شهر", us: "yes", desk: "no", chat: "no" },
  { feature: "مقایسه چند آگهی کنار هم", us: "yes", desk: "no", chat: "no" },
  { feature: "ذخیره آگهی‌های موردعلاقه", us: "yes", desk: "no", chat: "partial" },
  { feature: "گفتگوی مستقیم با مشاور", us: "yes", desk: "partial", chat: "yes" },
  { feature: "اطلاع‌رسانی آگهی تازه", us: "yes", desk: "no", chat: "partial" },
  { feature: "دسترسی از هر مکان و ساعت", us: "yes", desk: "no", chat: "yes" },
];

const MARKS: Record<Mark, { label: string; Icon: typeof Check; className: string }> = {
  yes: {
    label: "دارد",
    Icon: Check,
    className: "bg-success-container text-on-success-container",
  },
  partial: {
    label: "محدود",
    Icon: Minus,
    className: "bg-warning-container text-on-warning-container",
  },
  no: {
    label: "ندارد",
    Icon: X,
    className: "bg-surface-container-low text-muted",
  },
};

function MarkCell({ mark, strong }: { mark: Mark; strong?: boolean }) {
  const { label, Icon, className } = MARKS[mark];
  return (
    <td
      className={cn(
        "px-3 py-3.5 text-center align-middle sm:px-4",
        strong && "bg-secondary-container/40",
      )}
    >
      <span
        className={cn(
          "inline-flex size-7 items-center justify-center rounded-full",
          className,
          strong && mark === "yes" && "ring-2 ring-accent-600/40",
        )}
        title={label}
      >
        <Icon className="size-4" aria-hidden="true" />
        <span className="sr-only">{label}</span>
      </span>
    </td>
  );
}

/** One column of a mobile comparison card (label + mark badge). */
function StatusChip({
  label,
  mark,
  strong,
}: {
  label: string;
  mark: Mark;
  strong?: boolean;
}) {
  const { label: markLabel, Icon, className } = MARKS[mark];
  return (
    <div
      className={cn(
        "flex flex-col items-center gap-1.5 rounded-lg px-1 py-2",
        strong && "bg-secondary-container/40",
      )}
    >
      <span className="text-[10px] font-medium text-muted">{label}</span>
      <span
        className={cn(
          "inline-flex size-7 items-center justify-center rounded-full",
          className,
          strong && mark === "yes" && "ring-2 ring-accent-600/40",
        )}
        title={markLabel}
      >
        <Icon className="size-4" aria-hidden="true" />
        <span className="sr-only">{markLabel}</span>
      </span>
    </div>
  );
}

export function ComparisonSection() {
  return (
    <section className="border-y border-border-soft bg-surface-container-low py-16 sm:py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeading
          align="center"
          eyebrow="مقایسه شفاف"
          title="چرا ملکانو، نه فقط یک فهرست آگهی؟"
          subtitle="جستجوی دستی در دفتر کاغذی یا پیمایش کانال‌های پیام‌رسان وقت‌گیر و پر از اشتباه است. هر ردیف زیر قابلیتی است که همین حالا روی سایت وجود دارد."
        />

        {/* Mobile (<sm): the same rows as compact cards — no horizontal
            scroll, everything visible. sm+: the full table in the
            dir="ltr" scroller. */}
        <div className="space-y-3 sm:hidden">
          {ROWS.map((row) => (
            <div
              key={row.feature}
              className="rounded-card border border-border-soft bg-surface p-3.5 shadow-card"
            >
              <p className="text-xs font-bold text-foreground sm:text-sm">
                {row.feature}
              </p>
              <div className="mt-2.5 grid grid-cols-3 gap-2">
                <StatusChip label="ملکانو" mark={row.us} strong />
                <StatusChip label="دفتر کاغذی" mark={row.desk} />
                <StatusChip label="پیام‌رسان‌ها" mark={row.chat} />
              </div>
            </div>
          ))}
        </div>

        {/* dir="ltr" on the scroller + dir="rtl" on the table:
            in an RTL document, Chrome leaks a wider-than-viewport
            overflow-x-auto container's scrollable overflow to the
            document itself, making the whole page scroll sideways.
            An LTR scroller contains it; the explicit rtl table keeps
            the Persian column order (feature column on the right). */}
        <div dir="ltr" className="mt-10 hidden overflow-x-auto rounded-card border border-border-soft bg-surface shadow-card sm:block">
          <table dir="rtl" className="w-full min-w-[680px] border-collapse text-sm">
            <caption className="sr-only">
              مقایسه ملکانو با دفتر کاغذی و پیام‌رسان‌ها
            </caption>
            <thead>
              <tr className="border-b border-border-soft">
                <th
                  scope="col"
                  className="w-[40%] px-4 py-4 text-right text-xs font-bold text-muted sm:px-5"
                >
                  قابلیت
                </th>
                <th
                  scope="col"
                  className="bg-secondary-container/40 px-3 py-4 text-center text-xs font-black text-secondary sm:px-4 sm:text-sm"
                >
                  ملکانو
                </th>
                <th
                  scope="col"
                  className="px-3 py-4 text-center text-xs font-bold text-muted sm:px-4 sm:text-sm"
                >
                  دفتر کاغذی
                </th>
                <th
                  scope="col"
                  className="px-3 py-4 text-center text-xs font-bold text-muted sm:px-4 sm:text-sm"
                >
                  پیام‌رسان‌ها
                </th>
              </tr>
            </thead>
            <tbody>
              {ROWS.map((row) => (
                <tr
                  key={row.feature}
                  className="border-b border-border-soft last:border-b-0"
                >
                  <th
                    scope="row"
                    className="px-4 py-3.5 text-right text-xs font-medium text-foreground sm:px-5 sm:text-sm"
                  >
                    {row.feature}
                  </th>
                  <MarkCell mark={row.us} strong />
                  <MarkCell mark={row.desk} />
                  <MarkCell mark={row.chat} />
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <ul className="mt-4 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs text-muted">
          <li className="inline-flex items-center gap-1.5">
            <span className="inline-flex size-4 items-center justify-center rounded-full bg-success-container text-on-success-container">
              <Check className="size-3" aria-hidden="true" />
            </span>
            کامل
          </li>
          <li className="inline-flex items-center gap-1.5">
            <span className="inline-flex size-4 items-center justify-center rounded-full bg-warning-container text-on-warning-container">
              <Minus className="size-3" aria-hidden="true" />
            </span>
            محدود
          </li>
          <li className="inline-flex items-center gap-1.5">
            <span className="inline-flex size-4 items-center justify-center rounded-full bg-surface-container-low text-muted">
              <X className="size-3" aria-hidden="true" />
            </span>
            ندارد
          </li>
        </ul>
      </div>
    </section>
  );
}
