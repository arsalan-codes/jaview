"use client";

import {
  BookmarkCheck,
  BookmarkPlus,
  Boxes,
  Building2,
  ChevronLeft,
  ExternalLink,
  StickyNote,
  X,
} from "lucide-react";
import Link from "next/link";
import * as React from "react";

import type { BuildingInfo } from "@/lib/map3d";
import { cn } from "@/lib/utils";

/**
 * Building information panel (spec §5).
 *
 * Dark-glass like the rest of the map chrome (theme-independent, floats
 * over the basemap). Only fields that actually exist are rendered; the
 * "other metadata" section lists remaining primitive tags, capped.
 */

const BASIS_LABELS: Record<string, string> = {
  render_height: "ارتفاع رسمی (render_height)",
  height: "ارتفاع ثبت‌شده (height)",
  levels: "تخمین از تعداد طبقات",
  default: "ارتفاع پیش‌فرض (داده‌ای موجود نبود)",
};

const FIELD_LABELS: Record<string, string> = {
  "addr:street": "خیابان",
  "addr:housenumber": "پلاک",
  "addr:city": "شهر",
  building: "نوع بنا",
  type: "نوع",
  status: "وضعیت",
  operator: "بهره‌بردار",
};

/** Tags already rendered elsewhere — kept out of the metadata list. */
const HIDDEN_KEYS = new Set([
  "name",
  "name:fa",
  "name:en",
  "title",
  "height",
  "render_height",
  "min_height",
  "render_min_height",
  "building:levels",
  "levels",
  "id",
  "osm_id",
  "color",
  ...Object.keys(FIELD_LABELS),
]);

function formatMeters(value: number): string {
  return `${value.toLocaleString("fa-IR", { maximumFractionDigits: 1 })} متر`;
}

export function BuildingPanel({
  info,
  isPinned,
  onTogglePin,
  note,
  onSaveNote,
  syncEnabled,
  onClose,
  onFly,
}: {
  info: BuildingInfo;
  isPinned: boolean;
  onTogglePin: () => void;
  note: string | null;
  onSaveNote: (note: string) => void;
  syncEnabled: boolean;
  onClose: () => void;
  onFly: () => void;
}) {
  const [draft, setDraft] = React.useState(note ?? "");
  const rows: Array<{ label: string; value: string }> = [];
  for (const [key, label] of Object.entries(FIELD_LABELS)) {
    const value = info.properties[key];
    if (typeof value === "string" && value.trim()) {
      rows.push({ label, value: value.trim() });
    }
  }
  if (info.levels !== null) {
    rows.push({ label: "تعداد طبقات", value: String(info.levels) });
  }
  if (info.base > 0) {
    rows.push({ label: "ارتفاع از سطح پایه", value: formatMeters(info.base) });
  }

  const extra = Object.entries(info.properties)
    .filter(
      ([key, value]) =>
        !HIDDEN_KEYS.has(key) &&
        !key.startsWith("__") &&
        typeof value === "string" &&
        value.trim() !== "",
    )
    .slice(0, 10);

  return (
    <aside
      className={cn(
        "z-30 flex flex-col overflow-hidden border border-white/10 bg-primary-950/95 text-white shadow-2xl backdrop-blur-xl",
        "fixed inset-x-0 bottom-0 max-h-[64dvh] rounded-t-2xl",
        "lg:absolute lg:inset-x-auto lg:bottom-20 lg:right-4 lg:top-24 lg:max-h-none lg:w-[340px] lg:rounded-2xl",
      )}
      aria-label={`اطلاعات ساختمان: ${info.name ?? info.id}`}
      onKeyDown={(event) => {
        if (event.key === "Escape") onClose();
      }}
    >
      <header className="flex items-start gap-2 border-b border-white/10 p-4">
        <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl bg-white/10">
          <Building2 className="size-4.5 text-sky-300" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-sm font-extrabold">
            {info.name ?? "ساختمان بدون نام"}
          </h2>
          <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-white/60">
            <span
              className={cn(
                "rounded-full border px-2 py-px font-bold",
                info.kind === "custom"
                  ? "border-teal-400/30 bg-teal-500/20 text-teal-300"
                  : "border-white/15 bg-white/5 text-white/70",
              )}
            >
              {info.kind === "custom" ? "ساختمان ثبت‌شده" : "داده OSM"}
            </span>
            <span className="truncate font-mono text-[10px]" dir="ltr">
              {info.id}
            </span>
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="بستن اطلاعات ساختمان"
          className="flex size-8 shrink-0 items-center justify-center rounded-full bg-white/10 text-white/80 transition-colors hover:bg-white/20 hover:text-white"
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto p-4 pt-3">
        {/* Height — always present thanks to the fallback chain. */}
        <div className="rounded-xl border border-white/10 bg-white/5 p-3">
          <p className="text-[11px] text-white/55">ارتفاع</p>
          <p className="text-lg font-extrabold text-sky-300">
            {formatMeters(info.height)}
          </p>
          <p className="mt-0.5 text-[10px] text-white/55">
            {BASIS_LABELS[info.heightBasis]}
          </p>
        </div>

        {rows.length > 0 ? (
          <dl className="mt-3 space-y-1.5">
            {rows.map((row) => (
              <div
                key={row.label}
                className="flex items-center justify-between gap-3 rounded-lg bg-white/5 px-3 py-2 text-xs"
              >
                <dt className="text-white/55">{row.label}</dt>
                <dd className="truncate font-bold">{row.value}</dd>
              </div>
            ))}
          </dl>
        ) : null}

        {extra.length > 0 ? (
          <div className="mt-3">
            <p className="text-[11px] font-bold text-white/70">
              سایر اطلاعات
            </p>
            <ul className="mt-1.5 space-y-1">
              {extra.map(([key, value]) => (
                <li
                  key={key}
                  className="flex items-start justify-between gap-3 text-[11px]"
                >
                  <span className="shrink-0 font-mono text-white/55" dir="ltr">
                    {key}
                  </span>
                  <span className="truncate text-left text-white/80">
                    {String(value)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        <div className="mt-4 flex gap-2">
          <button
            type="button"
            onClick={onFly}
            className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full bg-accent-600 text-xs font-bold text-white transition-colors hover:bg-accent-700"
          >
            <ChevronLeft className="size-4" aria-hidden="true" />
            پرواز به ساختمان
          </button>
        </div>

        <button
          type="button"
          onClick={onTogglePin}
          aria-pressed={isPinned}
          className={cn(
            "mt-2 inline-flex h-10 w-full items-center justify-center gap-2 rounded-full border text-xs font-bold transition-colors",
            isPinned
              ? "border-amber-400/40 bg-amber-500/20 text-amber-200 hover:bg-amber-500/30"
              : "border-white/15 bg-white/5 text-white/85 hover:bg-white/10",
          )}
        >
          {isPinned ? (
            <BookmarkCheck className="size-4" aria-hidden="true" />
          ) : (
            <BookmarkPlus className="size-4" aria-hidden="true" />
          )}
          {isPinned ? "نشان‌شده به عنوان ملک" : "نشان‌کردن به عنوان ملک"}
        </button>
        {isPinned ? (
          <p className="mt-1.5 text-center text-[10px] leading-5 text-white/55">
            این ساختمان در نقشه به‌صورت حجم سه‌بعدی کهربایی نمایش داده می‌شود.
          </p>
        ) : null}

        {/* Note editor — only meaningful once the building is pinned. */}
        {isPinned ? (
          <div className="mt-3">
            <label
              htmlFor="pin-note"
              className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold text-white/70"
            >
              <StickyNote className="size-3.5" aria-hidden="true" />
              یادداشت شما
            </label>
            <textarea
              id="pin-note"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onBlur={() => {
                const next = draft.trim();
                if (next !== (note ?? "")) onSaveNote(next);
              }}
              rows={2}
              maxLength={500}
              placeholder="مثلاً: قیمت پیشنهادی، تماس با مالک، وضعیت بازدید…"
              className="w-full resize-none rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs leading-6 text-white outline-none transition-colors placeholder:text-white/50 focus:border-sky-400/50"
            />
            <p className="mt-1 text-[10px] leading-5 text-white/55">
              {syncEnabled ? (
                "یادداشت در حساب شما ذخیره و بین دستگاه‌ها همگام می‌شود."
              ) : (
                <>
                  برای ذخیره در حساب و همگام‌سازی بین دستگاه‌ها{" "}
                  <Link
                    href="/login"
                    className="text-sky-300 underline-offset-4 hover:underline"
                  >
                    وارد شوید
                  </Link>
                  .
                </>
              )}
            </p>
          </div>
        ) : null}
      </div>
    </aside>
  );
}

/** Small card shown when an application property marker is activated. */
export function PropertyMiniCard({
  title,
  price,
  slug,
  onShow3D,
  onClose,
}: {
  title: string;
  price: string;
  slug: string;
  onShow3D: () => void;
  onClose: () => void;
}) {
  return (
    <aside
      className={cn(
        "z-30 overflow-hidden border border-white/10 bg-primary-950/95 text-white shadow-2xl backdrop-blur-xl",
        // Mobile: dock above the controls/trays strip (toolbar ~bottom-36)
        // so the card never covers them; desktop stays the right panel.
        "fixed inset-x-0 bottom-40 rounded-t-2xl",
        "lg:absolute lg:inset-x-auto lg:bottom-20 lg:right-4 lg:w-[320px] lg:rounded-2xl",
      )}
      aria-label={`ملک: ${title}`}
    >
      <div className="flex items-start gap-3 p-4">
        <div className="min-w-0 flex-1">
          <p className="line-clamp-2 text-sm font-extrabold">{title}</p>
          <p className="mt-1 text-base font-extrabold text-sky-300">{price}</p>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onShow3D}
              className="inline-flex items-center gap-1 text-xs font-bold text-amber-300 underline-offset-4 hover:underline"
            >
              <Boxes className="size-3.5" aria-hidden="true" />
              نمایش سه‌بعدی ملک
            </button>
            <Link
              href={`/properties/${slug}`}
              className="inline-flex items-center gap-1 text-xs font-bold text-sky-300 underline-offset-4 hover:underline"
            >
              مشاهده صفحه ملک
              <ExternalLink className="size-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="بستن کارت ملک"
          className="flex size-8 shrink-0 items-center justify-center rounded-full bg-white/10 text-white/80 transition-colors hover:bg-white/20"
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      </div>
    </aside>
  );
}
