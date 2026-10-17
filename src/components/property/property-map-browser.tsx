"use client";

import "leaflet/dist/leaflet.css";

import L from "leaflet";
import * as React from "react";

import { cn } from "@/lib/utils";
import { formatListingPriceSummary, toPersianDigits } from "@/lib/format";

export type MapMarker = {
  id: string;
  slug: string;
  title: string;
  transactionType: string;
  propertyType: string;
  price: string;
  rent: string | null;
  deposit: string | null;
  area: number;
  bedrooms: number;
  bathrooms: number;
  parking: number;
  city: string | null;
  district: string | null;
  latitude: number | null;
  longitude: number | null;
  image: string | null;
};

const SAT_TILES =
  "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}";
const SAT_ATTR =
  'Tiles &copy; Esri &mdash; Source: Esri, Maxar, Earthstar Geographics';
const OSM_TILES = "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png";
const OSM_ATTR = '&copy; OpenStreetMap';

function pinIcon(active = false) {
  return L.divIcon({
    className: "amlak-pin",
    html: `<span style="
      display:block;width:24px;height:24px;border-radius:9999px;
      background:${active ? "#d97706" : "var(--color-accent-600)"};
      border:3px solid white;box-shadow:0 1px 6px rgba(0,0,0,.4);
      transform:translate(-50%,-50%);"></span>`,
    iconSize: [24, 24], iconAnchor: [12, 24],
  });
}

function popupHtml(marker: MapMarker): string {
  // Transaction-aware — rent/mortgage popups show deposit/rent, never a
  // bogus «۰ تومان» (BUG-01).
  const price = formatListingPriceSummary({
    transactionType: marker.transactionType,
    price: marker.price,
    rent: marker.rent,
    deposit: marker.deposit,
  });
  return `
    <div dir="rtl" style="min-width:200px;font-family:Vazirmatn,sans-serif">
      ${marker.image ? `<img src="${marker.image}" alt="" style="width:100%;height:110px;object-fit:cover;border-radius:8px;margin-bottom:8px" />` : ""}
      <a href="/properties/${marker.slug}" style="font-weight:800;font-size:13px;color:var(--secondary);text-decoration:none;line-height:1.7">
        ${marker.title}
      </a>
      <div style="margin-top:6px;font-size:12px;color:var(--muted);line-height:1.9">
        <div>💰 ${price}</div>
        <div>📐 ${toPersianDigits(marker.area)} متر · 🛏 ${toPersianDigits(marker.bedrooms)} اتاق · 🛁 ${toPersianDigits(marker.bathrooms)} سرویس</div>
        <div style="color:var(--muted)">${[marker.district, marker.city].filter(Boolean).join("، ")}</div>
      </div>
    </div>`;
}

/**
 * Satellite map of live listings (spec §10).
 * Esri World Imagery by default; markers carry a rich popup
 * linking to the listing detail.
 */
export function PropertyMapBrowser({
  markers,
  className,
}: {
  markers: MapMarker[];
  className?: string;
}) {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const mapRef = React.useRef<L.Map | null>(null);
  const layerRef = React.useRef<L.TileLayer | null>(null);
  const markersRef = React.useRef<L.LayerGroup | null>(null);
  const [mode, setMode] = React.useState<"sat" | "street">("sat");

  const validMarkers = React.useMemo(
    () =>
      markers.filter(
        (m) => typeof m.latitude === "number" && typeof m.longitude === "number",
      ),
    [markers],
  );

  // Init once.
  React.useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current, {
      center: [32.4279, 53.688],
      zoom: 5,
      scrollWheelZoom: true,
    });
    // Remove Leaflet's default English "Leaflet" prefix — the provider
    // attributions (Esri/OSM) stay visible as required.
    map.attributionControl.setPrefix(false);
    layerRef.current = L.tileLayer(SAT_TILES, { attribution: SAT_ATTR }).addTo(map);
    markersRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Toggle base layer.
  React.useEffect(() => {
    if (!mapRef.current || !layerRef.current) return;
    layerRef.current.remove();
    layerRef.current = L.tileLayer(mode === "sat" ? SAT_TILES : OSM_TILES, {
      attribution: mode === "sat" ? SAT_ATTR : OSM_ATTR,
    }).addTo(mapRef.current);
  }, [mode]);

  // Redraw markers + fit bounds.
  React.useEffect(() => {
    const group = markersRef.current;
    const map = mapRef.current;
    if (!group || !map) return;
    group.clearLayers();

    const bounds: L.LatLngExpression[] = [];
    for (const marker of validMarkers) {
      const m = L.marker([marker.latitude as number, marker.longitude as number], {
        icon: pinIcon(),
      });
      m.bindPopup(popupHtml(marker), { maxWidth: 260 });
      m.addTo(group);
      bounds.push([marker.latitude as number, marker.longitude as number]);
    }

    if (bounds.length > 0) {
      map.fitBounds(L.latLngBounds(bounds), { padding: [40, 40], maxZoom: 14 });
    }
  }, [validMarkers]);

  return (
    <div className={cn("amlak-map relative isolate overflow-hidden rounded-card border border-border-soft shadow-card", className)}>
      <div ref={containerRef} className="h-[420px] w-full" />
      <div className="absolute start-3 top-3 z-10 flex gap-1 rounded-full bg-surface/90 p-1 shadow-card backdrop-blur">
        <button
          type="button"
          onClick={() => setMode("sat")}
          className={cn(
            "rounded-full h-10 px-4 text-xs font-medium",
            mode === "sat" ? "bg-accent-600 text-white" : "text-foreground",
          )}
        >
          ماهواره
        </button>
        <button
          type="button"
          onClick={() => setMode("street")}
          className={cn(
            "rounded-full h-10 px-4 text-xs font-medium",
            mode === "street" ? "bg-accent-600 text-white" : "text-foreground",
          )}
        >
          نقشه
        </button>
      </div>
      {validMarkers.length === 0 ? (
        <div className="absolute inset-x-3 bottom-3 z-10 rounded-lg bg-surface/90 px-3 py-2 text-center text-xs text-muted backdrop-blur">
          با این فیلترها آگهیِ دارای موقعیت روی نقشه یافت نشد.
        </div>
      ) : null}
    </div>
  );
}
