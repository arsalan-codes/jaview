"use client";

import { useRouter, useSearchParams } from "next/navigation";
import * as React from "react";
import { RotateCcw, Search } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import {
  optionLabelOf,
  PRICE_OPTIONS,
  PROPERTY_TYPES,
  ROOM_OPTIONS,
  SORT_OPTIONS,
  TRANSACTION_TYPES,
} from "@/config/catalog";
import { toPersianDigits } from "@/lib/format";

/**
 * Filter sidebar (spec §8, §25).
 *
 * Every change updates the URL — the listing page reads the
 * URL server-side, so filters are shareable and JS-free
 * navigable.
 */

const AMENITY_FILTERS = [
  { key: "hasElevator", label: "آسانسور" },
  { key: "hasStorage", label: "انباری" },
  { key: "hasBalcony", label: "بالکن" },
  { key: "hasPool", label: "استخر" },
  { key: "isFurnished", label: "مبله" },
] as const;

type FilterState = {
  transaction: string;
  type: string;
  city: string;
  district: string;
  minPrice: string;
  maxPrice: string;
  minArea: string;
  maxArea: string;
  bedrooms: string;
  parking: string;
  yearMin: string;
  yearMax: string;
  amenities: Record<string, boolean>;
  sort: string;
};

function readFromParams(searchParams: URLSearchParams): FilterState {
  const amenities: Record<string, boolean> = {};
  for (const item of AMENITY_FILTERS) {
    const value = searchParams.get(item.key);
    amenities[item.key] = value === "1" || value === "true";
  }
  return {
    transaction: searchParams.get("transaction") ?? "",
    type: searchParams.get("type") ?? "",
    city: searchParams.get("city") ?? "",
    district: searchParams.get("district") ?? "",
    minPrice: searchParams.get("minPrice") ?? "",
    maxPrice: searchParams.get("maxPrice") ?? "",
    minArea: searchParams.get("minArea") ?? "",
    maxArea: searchParams.get("maxArea") ?? "",
    bedrooms: searchParams.get("bedrooms") ?? "",
    parking: searchParams.get("parking") ?? "",
    yearMin: searchParams.get("yearMin") ?? "",
    yearMax: searchParams.get("yearMax") ?? "",
    amenities,
    sort: searchParams.get("sort") ?? "newest",
  };
}

export function FilterSidebar({
  resultCount,
}: {
  resultCount?: number | null;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  // State is initialized from the URL; the parent passes a
  // `key` that changes with the URL so the component remounts
  // on back/forward navigation instead of syncing in an effect.
  const [filters, setFilters] = React.useState<FilterState>(() =>
    readFromParams(searchParams),
  );

  function apply(next: FilterState) {
    setFilters(next);
    const params = new URLSearchParams();
    if (next.transaction) params.set("transaction", next.transaction);
    if (next.type) params.set("type", next.type);
    if (next.city) params.set("city", next.city);
    if (next.district) params.set("district", next.district);
    if (next.minPrice) params.set("minPrice", next.minPrice);
    if (next.maxPrice) params.set("maxPrice", next.maxPrice);
    if (next.minArea) params.set("minArea", next.minArea);
    if (next.maxArea) params.set("maxArea", next.maxArea);
    if (next.bedrooms) params.set("bedrooms", next.bedrooms);
    if (next.parking) params.set("parking", next.parking);
    if (next.yearMin) params.set("yearMin", next.yearMin);
    if (next.yearMax) params.set("yearMax", next.yearMax);
    for (const [key, value] of Object.entries(next.amenities)) {
      if (value) params.set(key, "1");
    }
    if (next.sort && next.sort !== "newest") params.set("sort", next.sort);

    router.push(`/properties${params.toString() ? `?${params}` : ""}`);
  }

  function update(patch: Partial<FilterState>) {
    apply({ ...filters, ...patch });
  }

  function reset() {
    apply({
      transaction: "",
      type: "",
      city: "",
      district: "",
      minPrice: "",
      maxPrice: "",
      minArea: "",
      maxArea: "",
      bedrooms: "",
      parking: "",
      yearMin: "",
      yearMax: "",
      amenities: {},
      sort: "newest",
    });
  }

  const hasActive =
    Boolean(
      filters.transaction ||
        filters.type ||
        filters.city ||
        filters.district ||
        filters.minPrice ||
        filters.maxPrice ||
        filters.minArea ||
        filters.maxArea ||
        filters.bedrooms ||
        filters.parking ||
        filters.yearMin ||
        filters.yearMax ||
        Object.values(filters.amenities).some(Boolean),
    );

  return (
    <div className="flex flex-col gap-4">
      {/* Sort + reset row */}
      <div className="flex items-center gap-2">
        <Select
          value={filters.sort}
          onValueChange={(value) => update({ sort: value })}
          options={SORT_OPTIONS.map((o) => ({
            value: o.value,
            label: o.label,
          }))}
          placeholder="مرتب‌سازی"
          aria-label="مرتب‌سازی"
        />
        {hasActive ? (
          <Button
            variant="outline"
            size="sm"
            onClick={reset}
            aria-label="پاک کردن فیلترها"
          >
            <RotateCcw className="size-3.5" aria-hidden="true" />
            پاک‌سازی
          </Button>
        ) : null}
      </div>

      <Separator />

      {/* Transaction type */}
      <fieldset>
        <legend className="mb-2 text-sm font-bold text-foreground">
          نوع معامله
        </legend>
        <div className="flex flex-col gap-2">
          {TRANSACTION_TYPES.map((type) => (
            <label
              key={type.value}
              className="flex min-h-11 cursor-pointer items-center gap-2.5 text-base text-foreground"
            >
              <Checkbox
                checked={filters.transaction === type.value}
                onCheckedChange={(checked: boolean | "indeterminate") =>
                  update({
                    transaction: checked ? type.value : "",
                  })
                }
              />
              {type.label}
            </label>
          ))}
        </div>
      </fieldset>

      <Separator />

      {/* Property type */}
      <fieldset>
        <legend className="mb-2 text-sm font-bold text-foreground">
          نوع ملک
        </legend>
        <div className="flex flex-col gap-2">
          {PROPERTY_TYPES.map((type) => (
            <label
              key={type.value}
              className="flex min-h-11 cursor-pointer items-center gap-2.5 text-base text-foreground"
            >
              <Checkbox
                checked={filters.type === type.value}
                onCheckedChange={(checked: boolean | "indeterminate") =>
                  update({ type: checked ? type.value : "" })
                }
              />
              {type.label}
            </label>
          ))}
        </div>
      </fieldset>

      <Separator />

      {/* Location */}
      <fieldset>
        <legend className="mb-2 text-sm font-bold text-foreground">
          موقعیت
        </legend>
        <div className="flex flex-col gap-2">
          <Input
            value={filters.city}
            onChange={(event) =>
              update({ city: event.target.value })
            }
            placeholder="شهر"
            aria-label="شهر"
          />
          <Input
            value={filters.district}
            onChange={(event) =>
              update({ district: event.target.value })
            }
            placeholder="منطقه / محله"
            aria-label="منطقه"
          />
        </div>
      </fieldset>

      <Separator />

      {/* Price */}
      <fieldset>
        <legend className="mb-2 text-sm font-bold text-foreground">
          قیمت (تومان)
        </legend>
        <div className="flex items-center gap-2">
          <Input
            type="number"
            inputMode="numeric"
            value={filters.minPrice}
            onChange={(event) =>
              update({ minPrice: event.target.value })
            }
            placeholder="حداقل"
            aria-label="حداقل قیمت"
          />
          <span className="text-muted" aria-hidden="true">
            —
          </span>
          <Input
            type="number"
            inputMode="numeric"
            value={filters.maxPrice}
            onChange={(event) =>
              update({ maxPrice: event.target.value })
            }
            placeholder="حداکثر"
            aria-label="حداکثر قیمت"
          />
        </div>
        <div className="mt-2 flex flex-col gap-1">
          {PRICE_OPTIONS.map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => {
                const [min, max] = option.value.split("-");
                update({
                  minPrice: min === "0" ? "" : min,
                  maxPrice: max === "0" ? "" : max,
                });
              }}
              className={`flex min-h-11 items-center rounded-md px-3 text-start text-sm transition-colors ${
                optionLabelOf(PRICE_OPTIONS, `${filters.minPrice}-${filters.maxPrice}`) ===
                option.label
                  ? "bg-secondary-container text-on-secondary-container font-bold"
                  : "text-muted hover:bg-primary-container"
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>
      </fieldset>

      <Separator />

      {/* Area */}
      <fieldset>
        <legend className="mb-2 text-sm font-bold text-foreground">
          متراژ
        </legend>
        <div className="flex items-center gap-2">
          <Input
            type="number"
            inputMode="numeric"
            value={filters.minArea}
            onChange={(event) => update({ minArea: event.target.value })}
            placeholder="حداقل"
            aria-label="حداقل متراژ"
          />
          <span className="text-muted" aria-hidden="true">
            —
          </span>
          <Input
            type="number"
            inputMode="numeric"
            value={filters.maxArea}
            onChange={(event) => update({ maxArea: event.target.value })}
            placeholder="حداکثر"
            aria-label="حداکثر متراژ"
          />
        </div>
      </fieldset>

      <Separator />

      {/* Rooms & parking */}
      <fieldset>
        <legend className="mb-2 text-sm font-bold text-foreground">
          اتاق و پارکینگ
        </legend>
        <div className="flex flex-col gap-2">
          <Select
            aria-label="تعداد اتاق خواب"
            value={filters.bedrooms}
            onValueChange={(value) => update({ bedrooms: value })}
            options={ROOM_OPTIONS.map((o) => ({
              value: o.value,
              label: o.label,
            }))}
            placeholder="تعداد خواب: همه"
          />
          <Select
            aria-label="تعداد پارکینگ"
            value={filters.parking}
            onValueChange={(value) => update({ parking: value })}
            options={["0", "1", "2", "3"].map((value) => ({
              value,
              label: `${value === "0" ? "بدون" : toPersianDigits(value)} پارکینگ`,
            }))}
            placeholder="تعداد پارکینگ: همه"
          />
        </div>
      </fieldset>

      <Separator />

      {/* Amenities */}
      <fieldset>
        <legend className="mb-2 text-sm font-bold text-foreground">
          امکانات
        </legend>
        <div className="flex flex-col gap-2">
          {AMENITY_FILTERS.map((item) => (
            <label
              key={item.key}
              className="flex min-h-11 cursor-pointer items-center gap-2.5 text-base text-foreground"
            >
              <Checkbox
                checked={Boolean(filters.amenities[item.key])}
                onCheckedChange={(checked: boolean | "indeterminate") =>
                  update({
                    amenities: {
                      ...filters.amenities,
                      [item.key]: Boolean(checked),
                    },
                  })
                }
              />
              {item.label}
            </label>
          ))}
        </div>
      </fieldset>

      <Separator />

      {/* Year built */}
      <fieldset>
        <legend className="mb-2 text-sm font-bold text-foreground">
          سال ساخت
        </legend>
        <div className="flex items-center gap-2">
          <Input
            type="number"
            inputMode="numeric"
            value={filters.yearMin}
            onChange={(event) => update({ yearMin: event.target.value })}
            placeholder="از"
            aria-label="سال ساخت از"
          />
          <span className="text-muted" aria-hidden="true">
            —
          </span>
          <Input
            type="number"
            inputMode="numeric"
            value={filters.yearMax}
            onChange={(event) => update({ yearMax: event.target.value })}
            placeholder="تا"
            aria-label="سال ساخت تا"
          />
        </div>
      </fieldset>

      {resultCount != null ? (
        <div className="text-center text-xs text-muted">
          {resultCount.toLocaleString("fa-IR")} آگهی یافت شد
        </div>
      ) : null}
    </div>
  );
}

export function FilterDrawerTrigger() {
  return (
    <Button variant="outline" size="sm" aria-label="فیلترها">
      <Search className="size-4" aria-hidden="true" />
      فیلترها
    </Button>
  );
}
