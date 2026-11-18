"use client";

import { MapPin, Navigation } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { toPersianDigits } from "@/lib/format";

/**
 * City picker — first step of the city-map flow (spec §10):
 * the user picks a province, then a city, then the map opens
 * for that city only. Popular cities are one-tap shortcuts.
 */

export type PickerProvince = {
  id: string;
  name: string;
  slug: string;
  cities: { id: string; name: string; slug: string; isPopular: boolean }[];
};

export type PickerPopularCity = {
  id: string;
  name: string;
  slug: string;
  imageUrl: string | null;
  province: { name: string; slug: string };
  _count: { properties: number };
};

export function CityPicker({
  provinces,
  popularCities,
}: {
  provinces: PickerProvince[];
  popularCities: PickerPopularCity[];
}) {
  const router = useRouter();
  const [provinceSlug, setProvinceSlug] = React.useState("");
  const [citySlug, setCitySlug] = React.useState("");

  const province = provinces.find((p) => p.slug === provinceSlug);
  const cities = province?.cities ?? [];

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (citySlug) router.push(`/map?city=${citySlug}`);
  }

  return (
    <div className="space-y-10">
      {/* Selection card */}
      <form
        onSubmit={submit}
        className="rounded-card border border-border-soft bg-surface p-4 shadow-card sm:p-6"
      >
        <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <div className="space-y-1.5">
            <label
              htmlFor="picker-province"
              className="text-xs font-bold text-foreground"
            >
              استان
            </label>
            <Select
              id="picker-province"
              value={provinceSlug}
              onValueChange={(value) => {
                setProvinceSlug(value);
                setCitySlug("");
              }}
              options={provinces.map((p) => ({
                value: p.slug,
                label: `${p.name} (${toPersianDigits(p.cities.length)} شهر)`,
              }))}
              placeholder="استان"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="picker-city"
              className="text-xs font-bold text-foreground"
            >
              شهر
            </label>
            <Select
              id="picker-city"
              value={citySlug}
              onValueChange={setCitySlug}
              options={cities.map((c) => ({
                value: c.slug,
                label: c.name,
              }))}
              placeholder={provinceSlug ? "شهر" : "ابتدا استان را انتخاب کنید"}
              disabled={!provinceSlug}
            />
          </div>

          <Button type="submit" disabled={!citySlug} className="sm:mb-0">
            <Navigation className="size-4" aria-hidden="true" />
            نمایش روی نقشه
          </Button>
        </div>
      </form>

      {/* Popular cities */}
      {popularCities.length > 0 ? (
        <div>
          <h2 className="text-sm font-bold text-foreground">
            مناطق محبوب
          </h2>
          <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {popularCities.map((city) => (
              <Link
                key={city.id}
                href={`/map?city=${city.slug}`}
                className="group relative flex h-28 items-end overflow-hidden rounded-card border border-border-soft bg-primary-container shadow-card transition-[box-shadow,transform] duration-[var(--motion-duration-fast)] hover:-translate-y-0.5 hover:shadow-pop"
              >
                {city.imageUrl ? (
                  <Image
                    src={city.imageUrl}
                    alt={city.name}
                    fill
                    className="object-cover transition-transform duration-300 group-hover:scale-105"
                    sizes="(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw"
                    loading="lazy"
                  />
                ) : null}
                <div className="absolute inset-0 bg-gradient-to-t from-primary-950/85 via-primary-950/30 to-transparent" />
                <div className="relative z-10 flex w-full items-center justify-between gap-2 p-3">
                  <div className="min-w-0">
                    <p className="truncate font-bold text-white">{city.name}</p>
                    <p className="truncate text-[11px] text-white/70">
                      {city.province.name}
                    </p>
                  </div>
                  <span className="flex shrink-0 items-center gap-1 rounded-full bg-white/15 px-2 py-0.5 text-[10px] text-white backdrop-blur">
                    <MapPin className="size-3" aria-hidden="true" />
                    {toPersianDigits(city._count.properties)}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
