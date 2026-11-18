"use client";

import { Search } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import {
  AREA_OPTIONS,
  optionLabelOf,
  PRICE_OPTIONS,
  PROPERTY_TYPES,
  ROOM_OPTIONS,
} from "@/config/catalog";
import { cn } from "@/lib/utils";

/**
 * Hero search (spec §6) — keyword + city quick bar on top,
 * then the four quick filters from the reference mockup.
 *
 * All filters are written to the URL so the resulting search
 * is shareable (spec §35) and the listing page can read them
 * server-side.
 */

function toQuery(
  values: {
    q?: string;
    city?: string;
    type?: string;
    area?: string;
    price?: string;
    bedrooms?: string;
  },
): URLSearchParams {
  const params = new URLSearchParams();
  if (values.q) params.set("q", values.q);
  if (values.city) params.set("city", values.city);
  if (values.type) params.set("type", values.type);
  if (values.area) {
    const [min, max] = values.area.split("-");
    if (min && min !== "0") params.set("minArea", min);
    if (max && max !== "0") params.set("maxArea", max);
  }
  if (values.price) {
    const [min, max] = values.price.split("-");
    if (min && min !== "0") params.set("minPrice", min);
    if (max && max !== "0") params.set("maxPrice", max);
  }
  if (values.bedrooms) params.set("bedrooms", values.bedrooms);
  return params;
}

export function HeroSearch({
  compact = false,
}: {
  compact?: boolean;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [city, setCity] = React.useState(searchParams.get("city") ?? "");

  const [form, setForm] = React.useState({
    q: searchParams.get("q") ?? "",
    type: searchParams.get("type") ?? "",
    area: "",
    price: "",
    bedrooms: searchParams.get("bedrooms") ?? "",
  });

  function submit() {
    const params = toQuery({ ...form, city });
    router.push(`/properties${params.toString() ? `?${params}` : ""}`);
  }

  return (
    <div
      className={cn(
        "rounded-card bg-surface p-3 shadow-pop",
        compact && "p-2",
      )}
    >
      <form
        className="flex flex-col gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
        role="search"
        aria-label="جست‌وجوی ملک"
      >
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative flex-1">
            <label htmlFor="hero-q" className="sr-only">
              جست‌وجو در بین آگهی‌ها
            </label>
            <Input
              id="hero-q"
              value={form.q}
              onChange={(event) =>
                setForm({ ...form, q: event.target.value })
              }
              placeholder="جست‌وجو در بین آگهی‌ها..."
              className="h-12 pe-10 text-sm"
            />
            <Search
              className="pointer-events-none absolute end-3 top-1/2 size-4 -translate-y-1/2 text-muted"
              aria-hidden="true"
            />
          </div>

          <div className="flex gap-2">
            <Input
              value={city}
              onChange={(event) => setCity(event.target.value)}
              placeholder="شهر (مثلاً تهران)"
              aria-label="شهر"
              className="h-12 w-full text-sm sm:w-40"
            />
            <Button type="submit" size="lg" className="h-12 px-8">
              جست‌وجو
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Select
            name="type"
            aria-label="نوع ملک"
            value={form.type}
            onValueChange={(value) => setForm({ ...form, type: value })}
            options={PROPERTY_TYPES}
            placeholder={`نوع ملک: ${
              form.type ? optionLabelOf(PROPERTY_TYPES, form.type) : "همه"
            }`}
          />
          <Select
            aria-label="متراژ"
            value={form.area}
            onValueChange={(value) => setForm({ ...form, area: value })}
            options={AREA_OPTIONS}
            placeholder={
              form.area
                ? optionLabelOf(AREA_OPTIONS, form.area)
                : "متراژ: همه"
            }
          />
          <Select
            aria-label="قیمت"
            value={form.price}
            onValueChange={(value) => setForm({ ...form, price: value })}
            options={PRICE_OPTIONS}
            placeholder={
              form.price
                ? optionLabelOf(PRICE_OPTIONS, form.price)
                : "قیمت: همه"
            }
          />
          <Select
            aria-label="تعداد اتاق خواب"
            value={form.bedrooms}
            onValueChange={(value) => setForm({ ...form, bedrooms: value })}
            options={ROOM_OPTIONS.map((o) => ({ value: o.value, label: o.label }))}
            placeholder={
              form.bedrooms
                ? optionLabelOf(ROOM_OPTIONS, form.bedrooms)
                : "تعداد اتاق خواب: همه"
            }
          />
        </div>
      </form>
    </div>
  );
}
