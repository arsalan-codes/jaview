"use client";

import "maplibre-gl/dist/maplibre-gl.css";

import { AttributionControl, Map as MapLibreMap, Marker } from "maplibre-gl";
import * as React from "react";
import { Crosshair } from "lucide-react";

import { DEFAULT_CITY_ZOOM, DEFAULT_MAP_CENTER } from "@/config/map";
import { detectWebGLSupport } from "@/lib/map3d/capabilities";
import { getMapProvider } from "@/lib/map3d/provider";
import { ensureWorkerUrl } from "@/lib/map3d/worker";
import { cn } from "@/lib/utils";

/**
 * Interactive location picker used by the listing form's «موقعیت» step.
 *
 * The form's `latitude` / `longitude` are the single source of truth —
 * this component only reads them and reports picks, so the map and the
 * manual coordinate inputs can never drift apart. Clicking the map or
 * dragging the marker emits a new point; «بازگشت به ملک» flies back to
 * wherever the listing currently sits.
 *
 * Tiles are OpenFreeMap (MapLibre only, no paid provider) and the OSM
 * attribution stays visible. Without WebGL the map is replaced by a hint;
 * the manual inputs keep the step usable.
 */

type Props = {
  latitude: number | null;
  longitude: number | null;
  onChange: (latitude: number, longitude: number) => void;
  className?: string;
  /**
   * Where the map should sit for the selected city (from the form's
   * province/city selects). When it changes the map flies there, so the
   * «موقعیت» step always opens on the city the user actually chose.
   */
  center?: { lng: number; lat: number };
};

function pinElement(): HTMLDivElement {
  const el = document.createElement("div");
  el.setAttribute("aria-hidden", "true");
  el.style.cssText = [
    "width:16px",
    "height:16px",
    "background:#2563EB",
    "border:2px solid #fff",
    "border-radius:50% 50% 50% 0",
    "transform:rotate(-45deg)",
    "box-shadow:0 1px 4px rgba(0,0,0,.45)",
    "cursor:grab",
  ].join(";");
  return el;
}

export function LocationPicker({
  latitude,
  longitude,
  onChange,
  className,
  center,
}: Props) {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const mapRef = React.useRef<MapLibreMap | null>(null);
  const markerRef = React.useRef<Marker | null>(null);
  // The latest callback without re-creating the map on every render.
  const onChangeRef = React.useRef(onChange);
  React.useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  const hasPoint =
    typeof latitude === "number" &&
    typeof longitude === "number" &&
    Number.isFinite(latitude) &&
    Number.isFinite(longitude);

  const [supported] = React.useState(() => detectWebGLSupport());
  const [ready, setReady] = React.useState(false);

  React.useEffect(() => {
    if (!supported || !containerRef.current || mapRef.current) return;

    ensureWorkerUrl();
    const provider = getMapProvider();
    const start = hasPoint
      ? ([longitude as number, latitude as number] as [number, number])
      : center
        ? ([center.lng, center.lat] as [number, number])
        : ([DEFAULT_MAP_CENTER.lng, DEFAULT_MAP_CENTER.lat] as [number, number]);

    const map = new MapLibreMap({
      container: containerRef.current,
      style: provider.styleUrl,
      center: start,
      zoom: DEFAULT_CITY_ZOOM,
      bearing: 0,
      pitch: 0,
      attributionControl: false,
    });
    map.addControl(
      new AttributionControl({
        compact: true,
        customAttribution: provider.attribution,
      }),
      "bottom-right",
    );

    const place = (lngLat: { lng: number; lat: number }) => {
      onChangeRef.current(lngLat.lat, lngLat.lng);
    };

    map.on("click", (event) => place(event.lngLat));

    mapRef.current = map;
    setReady(true);

    return () => {
      markerRef.current?.remove();
      markerRef.current = null;
      map.remove();
      mapRef.current = null;
      setReady(false);
    };
    // Mount-only: coordinate changes are applied by the effect below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [supported]);

  // When the selected city changes, take the map to that city so the
  // «موقعیت» step always opens where the listing will be.
  const centerKey = center ? `${center.lng},${center.lat}` : "";
  React.useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map || !centerKey) return;
    const [lng, lat] = centerKey.split(",").map(Number);
    map.flyTo({ center: [lng, lat], zoom: DEFAULT_CITY_ZOOM });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, centerKey]);

  // Keep the marker in step with the form (map click, drag, manual input).
  React.useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map) return;

    if (!hasPoint) {
      markerRef.current?.remove();
      markerRef.current = null;
      return;
    }

    const lngLat: [number, number] = [longitude as number, latitude as number];

    if (!markerRef.current) {
      markerRef.current = new Marker({
        element: pinElement(),
        anchor: "bottom",
        draggable: true,
      })
        .setLngLat(lngLat)
        .addTo(map);
      markerRef.current.on("dragend", (event) => {
        const point = (event.target as Marker).getLngLat();
        onChangeRef.current(point.lat, point.lng);
      });
      return;
    }

    const current = markerRef.current.getLngLat();
    if (current.lng !== lngLat[0] || current.lat !== lngLat[1]) {
      markerRef.current.setLngLat(lngLat);
    }
  }, [ready, hasPoint, latitude, longitude]);

  // Fly back to the listing's own point (or the selected city's centre).
  const flyToPoint = React.useCallback(() => {
    const map = mapRef.current;
    if (!map) return;
    const fallback = center ?? DEFAULT_MAP_CENTER;
    map.flyTo({
      center: hasPoint
        ? [longitude as number, latitude as number]
        : [fallback.lng, fallback.lat],
      zoom: DEFAULT_CITY_ZOOM,
    });
  }, [hasPoint, latitude, longitude]);

  return (
    <div className={cn("relative", className)}>
      <div
        ref={containerRef}
        dir="ltr"
        className="h-64 w-full overflow-hidden rounded-lg border border-border-soft bg-primary-container sm:h-72"
        aria-label="نقشه انتخاب موقعیت ملک"
      />

      {supported ? (
        <button
          type="button"
          onClick={flyToPoint}
          className="absolute start-2 top-2 flex items-center gap-1.5 rounded-md border border-border-soft bg-surface/95 px-2.5 py-1.5 text-xs font-bold text-foreground shadow-card backdrop-blur transition-colors hover:bg-surface"
        >
          <Crosshair className="size-3.5 text-accent-600" aria-hidden="true" />
          بازگشت به ملک
        </button>
      ) : (
        <div className="flex h-64 w-full items-center justify-center rounded-lg border border-dashed border-border-soft bg-primary-container px-4 text-center text-xs text-muted sm:h-72">
          نقشه تعاملی در این مرورگر در دسترس نیست؛ مختصات را در فیلدهای
          بالا وارد کنید.
        </div>
      )}
    </div>
  );
}
