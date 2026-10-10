"use client";

import L from "leaflet";
import "leaflet/dist/leaflet.css";
import {
  Building,
  Building2,
  Castle,
  Home,
  Layers,
  MapPin,
  Maximize2,
  Search,
  SlidersHorizontal,
  Store,
  X,
} from "lucide-react";
import Link from "next/link";
import * as React from "react";

import { PropertyMiniPanel } from "@/components/map/property-mini-panel";
import type { MapMarker } from "@/components/property/property-map-browser";
import { toPersianDigits } from "@/lib/format";
import { cn } from "@/lib/utils";

/**
 * City map explorer (spec §10) — the second step of the flow:
 * once a city is chosen, this full-viewport satellite map shows every
 * listed property in that city. Clicking a pin highlights it, opens a
 * detail panel and pans the map so the pin stays visible.
 *
 * Floating panels use fixed dark-glass styling (independent of the
 * site theme) because they sit on top of satellite imagery.
 */

const SAT_TILES =
  "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}";
const SAT_ATTR =
  'Tiles &copy; Esri &mdash; Source: Esri, Maxar, Earthstar Geographics';
const OSM_TILES = "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png";
const OSM_ATTR = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';

const CATEGORIES = [
  { value: "ALL", label: "همه املاک", icon: Building2 },
  { value: "APARTMENT", label: "آپارتمان", icon: Building },
  { value: "VILLA", label: "ویلا", icon: Castle },
  { value: "HOUSE", label: "خانه", icon: Home },
  { value: "SHOP", label: "مغازه", icon: Store },
  { value: "COMMERCIAL", label: "تجاری", icon: Building2 },
  { value: "OFFICE", label: "دفتر", icon: Building },
  { value: "LAND", label: "زمین", icon: Layers },
] as const;

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** Circular pin; the selected one grows and gets a pulsing ring. */
function pinIcon(selected: boolean) {
  const size = selected ? 30 : 22;
  const core = `width:${size}px;height:${size}px;border-radius:9999px;background:#2563eb;border:3px solid #fff;box-shadow:0 4px 14px rgba(0,0,0,.45)${
    selected ? ", 0 0 0 4px rgba(59,130,246,.4)" : ""
  }`;
  return L.divIcon({
    className: "amlak-pin",
    html: selected
      ? `<span style="position:relative;display:block;width:${size}px;height:${size}px"><span class="amlak-pulse-ring"></span><span style="position:absolute;inset:0;${core}"></span></span>`
      : `<span style="display:block;${core}"></span>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });
}

/** Label pill shown over the selected pin. */
function pinLabel(marker: MapMarker): string {
  const price = Number(marker.price).toLocaleString("fa-IR");
  return `<div style="text-align:right"><b>${escapeHtml(marker.title)}</b><br/><span style="color:#93c5fd">${price} تومان</span></div>`;
}

export function CityMapExplorer({
  city,
  markers,
}: {
  city: { name: string; slug: string; provinceName: string };
  markers: MapMarker[];
}) {
  const mapEl = React.useRef<HTMLDivElement>(null);
  const mapRef = React.useRef<L.Map | null>(null);
  const tileRef = React.useRef<L.TileLayer | null>(null);
  const groupRef = React.useRef<L.LayerGroup | null>(null);
  const markerRefs = React.useRef<Map<string, L.Marker>>(new Map());

  const [mode, setMode] = React.useState<"sat" | "street">("sat");
  const [typeFilter, setTypeFilter] = React.useState<string>("ALL");
  const [query, setQuery] = React.useState("");
  const [selectedId, setSelectedId] = React.useState<string | null>(null);

  /** Marker counts per category (for the sidebar badges). */
  const counts = React.useMemo(() => {
    const map: Record<string, number> = { ALL: markers.length };
    for (const marker of markers) {
      map[marker.propertyType] = (map[marker.propertyType] ?? 0) + 1;
    }
    return map;
  }, [markers]);

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    return markers.filter((marker) => {
      if (typeFilter !== "ALL" && marker.propertyType !== typeFilter) {
        return false;
      }
      if (!q) return true;
      return [marker.title, marker.district, marker.city]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(q));
    });
  }, [markers, typeFilter, query]);

  const selected = React.useMemo(
    () => filtered.find((marker) => marker.id === selectedId) ?? null,
    [filtered, selectedId],
  );

  /* Filter changes dismiss the open panel (event-driven — no effect). */
  const changeTypeFilter = (value: string) => {
    setTypeFilter(value);
    setSelectedId(null);
  };
  const changeQuery = (value: string) => {
    setQuery(value);
    setSelectedId(null);
  };

  // Init the map once.
  React.useEffect(() => {
    if (!mapEl.current || mapRef.current) return;
    const map = L.map(mapEl.current, {
      center: [32.4279, 53.688],
      zoom: 5,
      scrollWheelZoom: true,
    });
    // Remove Leaflet's default English "Leaflet" prefix — the provider
    // attributions (Esri/OSM) stay visible as required.
    map.attributionControl.setPrefix(false);
    tileRef.current = L.tileLayer(SAT_TILES, {
      attribution: SAT_ATTR,
    }).addTo(map);
    groupRef.current = L.layerGroup().addTo(map);
    map.on("click", () => setSelectedId(null));
    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
      groupRef.current = null;
      tileRef.current = null;
      markerRefs.current = new Map();
    };
  }, []);

  // Swap base layer.
  React.useEffect(() => {
    const map = mapRef.current;
    if (!map || !tileRef.current) return;
    tileRef.current.remove();
    tileRef.current = L.tileLayer(mode === "sat" ? SAT_TILES : OSM_TILES, {
      attribution: mode === "sat" ? SAT_ATTR : OSM_ATTR,
    }).addTo(map);
  }, [mode]);

  // Redraw markers and fit the viewport to the filtered set.
  React.useEffect(() => {
    const map = mapRef.current;
    const group = groupRef.current;
    if (!map || !group) return;
    group.clearLayers();
    markerRefs.current = new Map();

    const bounds: L.LatLngExpression[] = [];
    for (const marker of filtered) {
      const pin = L.marker(
        [marker.latitude as number, marker.longitude as number],
        { icon: pinIcon(false), riseOnHover: true },
      );
      pin.on("click", () => setSelectedId(marker.id));
      pin.addTo(group);
      markerRefs.current.set(marker.id, pin);
      bounds.push([marker.latitude as number, marker.longitude as number]);
    }
    if (bounds.length > 0) {
      map.fitBounds(L.latLngBounds(bounds), { padding: [60, 60], maxZoom: 14 });
    }
  }, [filtered]);

  // Apply selection styling, label and pan.
  React.useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    for (const [id, pin] of markerRefs.current) {
      const isSelected = id === selectedId;
      pin.setIcon(pinIcon(isSelected));
      pin.setZIndexOffset(isSelected ? 1000 : 0);
      if (!isSelected) pin.unbindTooltip();
    }
    if (selectedId && selected) {
      const pin = markerRefs.current.get(selectedId);
      if (pin) {
        pin.bindTooltip(pinLabel(selected), {
          permanent: true,
          direction: "top",
          offset: [0, -16],
          className: "amlak-pin-label",
          opacity: 1,
        });
        const latlng = pin.getLatLng();
        map.flyTo(latlng, Math.max(map.getZoom(), 14), { duration: 0.7 });
        map.once("moveend", () => {
          const isDesktop = window.matchMedia("(min-width: 1024px)").matches;
          map.panInside(latlng, {
            paddingTopLeft: [60, 90],
            paddingBottomRight: isDesktop ? [400, 340] : [40, 60],
          });
        });
      }
    }
  }, [selectedId, selected]);

  const fitAll = React.useCallback(() => {
    const map = mapRef.current;
    if (!map || filtered.length === 0) return;
    map.fitBounds(
      L.latLngBounds(
        filtered.map((marker) => [
          marker.latitude as number,
          marker.longitude as number,
        ]),
      ),
      { padding: [60, 60], maxZoom: 14 },
    );
  }, [filtered]);

  const others = React.useMemo(
    () => filtered.filter((marker) => marker.id !== selectedId).slice(0, 6),
    [filtered, selectedId],
  );

  // No mapped listings in this city at all → guided empty state.
  if (markers.length === 0) {
    return (
      <div className="flex h-[calc(100dvh_-_4rem)] items-center justify-center bg-primary-950 px-4">
        <div className="max-w-md rounded-2xl border border-white/10 bg-white/5 p-8 text-center backdrop-blur">
          <MapPin className="mx-auto size-10 text-accent-300" aria-hidden="true" />
          <h1 className="mt-4 font-display text-lg font-extrabold text-white">
            هنوز ملکی روی نقشه {city.name} ثبت نشده است
          </h1>
          <p className="mt-2 text-sm text-white/65">
            آگهی‌های این شهر موقعیت مکانی روی نقشه ندارند یا هنوز منتشر
            نشده‌اند. می‌توانید نمای لیستی را ببینید یا شهر دیگری انتخاب کنید.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <Link
              href={`/properties?city=${city.slug}`}
              className="inline-flex h-10 items-center rounded-full bg-accent-600 px-5 text-sm font-bold text-white transition-colors hover:bg-accent-700"
            >
              نمای لیستی املاک
            </Link>
            <Link
              href="/map"
              className="inline-flex h-10 items-center rounded-full border border-white/20 px-5 text-sm font-bold text-white transition-colors hover:bg-white/10"
            >
              تغییر شهر
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="relative h-[calc(100dvh_-_4rem)] w-full overflow-hidden bg-[#061220]"
      dir="rtl"
    >
      <h1 className="sr-only">نقشه شهر {city.name}</h1>
      <div
        ref={mapEl}
        className="amlak-map absolute inset-0 z-0"
        role="application"
        aria-label={`نقشه املاک ${city.name}`}
      />

      {/* Cinematic vignette over the imagery */}
      <div
        className="pointer-events-none absolute inset-0 z-[600]"
        style={{
          background:
            "radial-gradient(120% 95% at 50% 42%, transparent 52%, rgba(6,18,32,0.55) 100%)",
        }}
        aria-hidden="true"
      />

      {/* Top bar: city, search, count */}
      <div className="absolute inset-x-0 top-0 z-[1100] flex flex-wrap items-center gap-2 p-3 lg:flex-nowrap lg:p-4">
        <Link
          href="/map"
          className="glass-dark flex h-11 shrink-0 items-center gap-2 rounded-full px-4 text-sm font-bold transition-colors hover:bg-primary-900/80"
          aria-label={`تغییر شهر — شهر فعلی ${city.name}`}
        >
          <MapPin className="size-4 text-accent-300" aria-hidden="true" />
          {city.name}
          <span className="text-[11px] font-normal text-white/60">
            / {city.provinceName}
          </span>
          <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-normal text-white/75">
            تغییر شهر
          </span>
        </Link>

        <label className="glass-dark flex h-11 min-w-0 flex-1 items-center gap-2 rounded-full px-4 lg:mx-auto lg:max-w-md">
          <Search className="size-4 shrink-0 text-white/50" aria-hidden="true" />
          <span className="sr-only">جست‌وجو در املاک این شهر</span>
          <input
            type="search"
            value={query}
            onChange={(event) => changeQuery(event.target.value)}
            placeholder={`جست‌وجو در املاک ${city.name}...`}
            className="h-full w-full bg-transparent text-sm text-white outline-none placeholder:text-white/45"
          />
          {query ? (
            <button
              type="button"
              onClick={() => changeQuery("")}
              aria-label="پاک کردن جست‌وجو"
              className="text-white/60 transition-colors hover:text-white"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          ) : null}
        </label>

        <div className="glass-dark hidden h-11 shrink-0 items-center gap-2 rounded-full px-4 text-xs text-white/80 lg:flex">
          <Building2 className="size-3.5 text-accent-300" aria-hidden="true" />
          {toPersianDigits(filtered.length)} ملک روی نقشه
        </div>
      </div>

      {/* Category panel — desktop, left */}
      <aside className="absolute left-3 top-44 z-[1100] hidden w-48 lg:block">
        <div className="glass-dark overflow-hidden rounded-2xl p-1.5">
          {CATEGORIES.filter(
            (category) =>
              category.value === "ALL" || (counts[category.value] ?? 0) > 0,
          ).map((category) => {
            const active = typeFilter === category.value;
            return (
              <button
                key={category.value}
                type="button"
                onClick={() => changeTypeFilter(category.value)}
                aria-pressed={active}
                className={cn(
                  "flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
                  active
                    ? "bg-accent-600 text-white"
                    : "text-white/80 hover:bg-white/10 hover:text-white",
                )}
              >
                <category.icon className="size-4" aria-hidden="true" />
                {category.label}
                <span
                  className={cn(
                    "num ms-auto text-[10px]",
                    active ? "text-white/85" : "text-white/45",
                  )}
                >
                  {toPersianDigits(counts[category.value] ?? 0)}
                </span>
              </button>
            );
          })}
        </div>
      </aside>

      {/* Category chips — mobile, above the bottom row */}
      <div dir="ltr" className="absolute inset-x-0 bottom-[4.75rem] z-[1100] flex gap-2 overflow-x-auto px-3 pb-1 no-scrollbar lg:hidden">
        {CATEGORIES.filter(
          (category) =>
            category.value === "ALL" || (counts[category.value] ?? 0) > 0,
        ).map((category) => {
          const active = typeFilter === category.value;
          return (
            <button
              key={category.value}
              type="button"
              onClick={() => setTypeFilter(category.value)}
              aria-pressed={active}
              className={cn(
                "glass-dark flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-xs font-medium",
                active
                  ? "border-accent-500/60 bg-accent-600/90 text-white"
                  : "text-white/85",
              )}
            >
              <category.icon className="size-3.5" aria-hidden="true" />
              {category.label}
              <span className="num text-[10px] opacity-70">
                {toPersianDigits(counts[category.value] ?? 0)}
              </span>
            </button>
          );
        })}
      </div>

      {/* Bottom row: filter link (+ layer toggle on mobile) */}
      <div dir="ltr" className="absolute inset-x-0 bottom-6 z-[1100] flex items-center gap-2 overflow-x-auto px-3 no-scrollbar lg:inset-x-auto lg:bottom-3 lg:left-1/2 lg:-translate-x-1/2">
        <Link
          href={`/properties?city=${city.slug}`}
          className="glass-dark flex h-10 shrink-0 items-center gap-2 rounded-full px-4 text-xs font-medium text-white/90 transition-colors hover:bg-primary-900/80"
        >
          <SlidersHorizontal className="size-3.5" aria-hidden="true" />
          فیلترها و جستوجوی پیشرفته
        </Link>
        <button
          type="button"
          onClick={() =>
            setMode((current) => (current === "sat" ? "street" : "sat"))
          }
          className="glass-dark flex h-10 shrink-0 items-center gap-2 rounded-full px-4 text-xs font-medium text-white/90 lg:hidden"
        >
          <Layers className="size-3.5" aria-hidden="true" />
          {mode === "sat" ? "نمای خیابانی" : "نمای ماهواره‌ای"}
        </button>
      </div>

      {/* Desktop map controls — bottom left */}
      <div className="absolute bottom-3 left-3 z-[1100] hidden flex-col gap-2 lg:flex">
        <button
          type="button"
          onClick={() =>
            setMode((current) => (current === "sat" ? "street" : "sat"))
          }
          className="glass-dark flex h-10 items-center gap-2 rounded-xl px-3.5 text-xs font-medium text-white/90"
        >
          <Layers className="size-3.5" aria-hidden="true" />
          {mode === "sat" ? "نمای خیابانی" : "نمای ماهواره‌ای"}
        </button>
        <button
          type="button"
          onClick={fitAll}
          className="glass-dark flex h-10 items-center gap-2 rounded-xl px-3.5 text-xs font-medium text-white/90"
        >
          <Maximize2 className="size-3.5" aria-hidden="true" />
          نمای کل شهر
        </button>
      </div>

      {/* No results for the active filter */}
      {filtered.length === 0 ? (
        <div className="absolute inset-0 z-[1150] flex items-center justify-center px-4">
          <div className="glass-dark max-w-sm rounded-2xl p-6 text-center">
            <Search className="mx-auto size-8 text-white/50" aria-hidden="true" />
            <p className="mt-3 text-sm font-bold text-white">
              ملکی با این فیلتر پیدا نشد
            </p>
            <p className="mt-1 text-xs text-white/60">
              عبارت جست‌وجو یا دسته‌بندی را تغییر دهید.
            </p>
            <button
              type="button"
              onClick={() => {
                changeQuery("");
                changeTypeFilter("ALL");
              }}
              className="mt-4 inline-flex h-9 items-center rounded-full bg-accent-600 px-4 text-xs font-bold text-white transition-colors hover:bg-accent-700"
            >
              پاک کردن فیلترها
            </button>
          </div>
        </div>
      ) : null}

      {/* Selected property panel */}
      {selected ? (
        <PropertyMiniPanel
          marker={selected}
          citySlug={city.slug}
          others={others}
          onSelect={(id) => setSelectedId(id)}
          onClose={() => setSelectedId(null)}
        />
      ) : null}
    </div>
  );
}
