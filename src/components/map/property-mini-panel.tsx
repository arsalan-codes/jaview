"use client";

import {
  BedDouble,
  Building2,
  Car,
  ChevronLeft,
  MapPin,
  Ruler,
  X,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";

import type { MapMarker } from "@/components/property/property-map-browser";
import { Button } from "@/components/ui/button";
import {
  formatArea,
  formatNumber,
  formatPrice,
} from "@/lib/format";
import { cn } from "@/lib/utils";

/**
 * Property detail panel for the city map (spec §10) — mirrors the
 * "click a pin → rich details" flow. Fixed dark-glass styling: it
 * floats over satellite imagery, so it is theme-independent.
 */

const TRANSACTION_LABELS: Record<string, string> = {
  SALE: "فروش",
  RENT: "اجاره",
  MORTGAGE: "رهن",
};

const TRANSACTION_PILLS: Record<string, string> = {
  SALE: "bg-emerald-500/20 text-emerald-300 border-emerald-400/30",
  RENT: "bg-blue-500/20 text-blue-300 border-blue-400/30",
  MORTGAGE: "bg-amber-500/20 text-amber-300 border-amber-400/30",
};

function StatBox({
  icon: Icon,
  label,
  value,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
}) {
  return (
    <div className="flex flex-col items-center gap-1 rounded-xl border border-white/10 bg-white/5 px-2 py-2.5 text-center">
      <Icon className="size-4 text-accent-300" />
      <span className="text-xs font-bold text-white">{value}</span>
      <span className="text-[10px] text-white/55">{label}</span>
    </div>
  );
}

export function PropertyMiniPanel({
  marker,
  citySlug,
  others,
  onSelect,
  onClose,
}: {
  marker: MapMarker;
  citySlug: string;
  others: MapMarker[];
  onSelect: (id: string) => void;
  onClose: () => void;
}) {
  return (
    <aside
      className={cn(
        "z-[1200] flex flex-col overflow-hidden border border-white/10 bg-[#0a1626]/95 text-white shadow-2xl backdrop-blur-xl",
        // Mobile: bottom sheet
        "fixed inset-x-0 bottom-0 max-h-[74dvh] rounded-t-2xl",
        // Desktop: floating right panel, clear of map controls below
        "lg:absolute lg:inset-x-auto lg:bottom-28 lg:right-4 lg:top-24 lg:max-h-none lg:w-[360px] lg:rounded-2xl",
      )}
      aria-label={`جزئیات ملک: ${marker.title}`}
    >
      {/* Cover */}
      <div className="relative aspect-[16/9] w-full shrink-0 overflow-hidden bg-primary-900">
        {marker.image ? (
          <Image
            src={marker.image}
            alt={marker.title}
            fill
            sizes="(min-width: 1024px) 360px, 100vw"
            className="object-cover"
          />
        ) : (
          <div className="flex size-full items-center justify-center">
            <Building2 className="size-10 text-white/30" aria-hidden="true" />
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#0a1626]/70 via-transparent to-transparent" />
        <button
          type="button"
          onClick={onClose}
          aria-label="بستن جزئیات"
          className="absolute left-3 top-3 flex size-8 items-center justify-center rounded-full bg-black/50 text-white backdrop-blur transition-colors hover:bg-black/75"
        >
          <X className="size-4" aria-hidden="true" />
        </button>
        <span
          className={cn(
            "absolute bottom-3 right-3 rounded-full border px-2.5 py-0.5 text-[11px] font-bold backdrop-blur",
            TRANSACTION_PILLS[marker.transactionType] ??
              "border-white/20 bg-white/10 text-white",
          )}
        >
          {TRANSACTION_LABELS[marker.transactionType] ??
            marker.transactionType}
        </span>
      </div>

      {/* Body */}
      <div className="min-h-0 flex-1 overflow-y-auto p-4">
        <h2 className="font-display text-base font-extrabold leading-7">
          <Link
            href={`/properties/${marker.slug}`}
            className="outline-offset-4 hover:underline"
          >
            {marker.title}
          </Link>
        </h2>
        <p className="mt-1 flex items-center gap-1 text-xs text-white/60">
          <MapPin className="size-3.5 shrink-0 text-accent-300" aria-hidden="true" />
          {[marker.district, marker.city].filter(Boolean).join("، ") || "—"}
        </p>

        {/* Quick stats */}
        <div className="mt-3 grid grid-cols-3 gap-2">
          <StatBox
            icon={Ruler}
            label="متراژ"
            value={formatArea(marker.area)}
          />
          <StatBox
            icon={BedDouble}
            label="خواب"
            value={formatNumber(marker.bedrooms)}
          />
          <StatBox
            icon={Car}
            label="پارکینگ"
            value={formatNumber(marker.parking)}
          />
        </div>

        {/* Price */}
        <div className="mt-3 rounded-xl border border-white/10 bg-white/5 p-3">
          <p className="text-[11px] text-white/55">قیمت</p>
          <p className="text-lg font-extrabold text-accent-300 num">
            {formatPrice(marker.price)}
          </p>
          {marker.deposit ? (
            <p className="mt-0.5 text-[11px] text-white/65">
              ودیعه: {formatPrice(marker.deposit)}
            </p>
          ) : null}
          {marker.rent ? (
            <p className="mt-0.5 text-[11px] text-white/65">
              اجاره ماهانه: {formatPrice(marker.rent)}
            </p>
          ) : null}
        </div>

        <Button asChild className="mt-3 w-full">
          <Link href={`/properties/${marker.slug}`}>مشاهده جزئیات ملک</Link>
        </Button>

        {/* Other properties in this city */}
        {others.length > 0 ? (
          <div className="mt-4">
            <p className="text-xs font-bold text-white/80">
              سایر املاک روی نقشه
            </p>
            <ul className="mt-2 space-y-1">
              {others.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => onSelect(item.id)}
                    className="flex w-full items-center gap-2.5 rounded-xl p-1.5 text-right transition-colors hover:bg-white/10"
                  >
                    <span className="relative size-11 shrink-0 overflow-hidden rounded-lg bg-primary-900">
                      {item.image ? (
                        <Image
                          src={item.image}
                          alt=""
                          fill
                          sizes="44px"
                          className="object-cover"
                        />
                      ) : (
                        <Building2
                          className="absolute inset-0 m-auto size-4 text-white/30"
                          aria-hidden="true"
                        />
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-xs font-bold">
                        {item.title}
                      </span>
                      <span className="num block text-[11px] text-accent-300">
                        {formatPrice(item.price)}
                      </span>
                    </span>
                    <ChevronLeft
                      className="size-4 shrink-0 text-white/40"
                      aria-hidden="true"
                    />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        <Link
          href={`/properties?city=${citySlug}`}
          className="mt-4 block text-center text-[11px] text-accent-300 underline-offset-4 hover:underline"
        >
          مشاهده همه املاک {marker.city ?? ""} در نمای لیستی
        </Link>
      </div>
    </aside>
  );
}
