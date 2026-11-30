"use client";

import "leaflet/dist/leaflet.css";

import L from "leaflet";
import * as React from "react";

import { boundaryPolygonFeature, type BoundaryPoint } from "@/lib/geo/boundary";
import { cn } from "@/lib/utils";

const FALLBACK_TILE_URL = process.env.NEXT_PUBLIC_MAP_FALLBACK_TILE_URL ?? "";
const FALLBACK_TILE_ATTRIBUTION =
  process.env.NEXT_PUBLIC_MAP_FALLBACK_TILE_ATTRIBUTION ?? "";

/**
 * Map abstraction (spec §10).
 *
 * Renders the property location. Provider is pluggable:
 *   - default: OpenStreetMap raster tiles (no API key)
 *   - MAP_API_KEY set + MAP_PROVIDER=mapbox → Mapbox tiles
 *
 * In the public view the marker is deliberately jittered to a
 * nearby block so the exact address is not exposed (spec §10).
 */

const MAPBOX_ACCESS_TOKEN = process.env.NEXT_PUBLIC_MAP_API_KEY ?? "";

function tileUrl(): string {
  const provider = process.env.NEXT_PUBLIC_MAP_PROVIDER ?? "osm";
  if (provider === "mapbox" && MAPBOX_ACCESS_TOKEN) {
    return `https://api.mapbox.com/styles/v1/mapbox/streets-v12/tiles/{z}/{x}/{y}?access_token=${MAPBOX_ACCESS_TOKEN}`;
  }
  return "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png";
}

function tileAttribution(): string {
  const provider = process.env.NEXT_PUBLIC_MAP_PROVIDER ?? "osm";
  if (provider === "mapbox" && MAPBOX_ACCESS_TOKEN) {
    return '© <a href="https://www.mapbox.com/about/maps/">Mapbox</a> © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';
  }
  return '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';
}

/** Slight jitter so the public map shows an approximate location. */
function approximate(lat: number, lng: number): [number, number] {
  const jitter = 0.004;
  return [
    lat + (Math.sin(lat * 1000) * jitter) / 2,
    lng + (Math.cos(lng * 1000) * jitter) / 2,
  ];
}

export function MapView({
  latitude,
  longitude,
  boundary = null,
  title,
  className,
  precise = false,
}: {
  latitude: number | null;
  longitude: number | null;
  /** Hand-drawn footprint from the listing form. */
  boundary?: BoundaryPoint[] | null;
  title: string;
  className?: string;
  precise?: boolean;
}) {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const mapRef = React.useRef<L.Map | null>(null);
  const [usingFallback, setUsingFallback] = React.useState(false);
  const polygonRef = React.useRef<L.Polygon | null>(null);

  const coordinates = React.useMemo<[number, number]>(() => {
    if (latitude === null || longitude === null) return [35.6892, 51.389];
    return precise
      ? [latitude, longitude]
      : approximate(latitude, longitude);
  }, [latitude, longitude, precise]);

  React.useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: coordinates,
      zoom: 14,
      scrollWheelZoom: false,
    });
    mapRef.current = map;

    const primaryTiles = L.tileLayer(tileUrl(), {
      attribution: tileAttribution(),
      maxZoom: 19,
    });
    let fallbackActivated = false;
    let tileErrors = 0;

    primaryTiles.on("tileerror", () => {
      tileErrors += 1;
      if (
        fallbackActivated ||
        tileErrors < 3 ||
        !FALLBACK_TILE_URL.trim() ||
        !FALLBACK_TILE_ATTRIBUTION.trim()
      ) return;

      fallbackActivated = true;
      map.removeLayer(primaryTiles);
      L.tileLayer(FALLBACK_TILE_URL, {
        attribution: FALLBACK_TILE_ATTRIBUTION,
        maxZoom: 19,
      }).addTo(map);
      setUsingFallback(true);
    });
    primaryTiles.addTo(map);

    // Property titles are user-controlled. Pass a DOM node with textContent
    // instead of an HTML string so markup/script payloads render as text.
    const popupContent = document.createElement("div");
    popupContent.dir = "rtl";
    popupContent.textContent = title;
    L.marker(coordinates).addTo(map).bindPopup(popupContent);

    return () => {
      map.remove();
      mapRef.current = null;
      polygonRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep the view and the optional footprint in sync. Public maps are
  // deliberately approximate (spec §10): the ring is shifted by the
  // exact same jitter as the pin, so the highlight never reveals the
  // true address while still showing the plot's shape and size.
  React.useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    polygonRef.current?.remove();
    polygonRef.current = null;

    if (boundary && boundary.length >= 3 && latitude !== null && longitude !== null) {
      const deltaLat = coordinates[0] - latitude;
      const deltaLng = coordinates[1] - longitude;
      const geometry = boundaryPolygonFeature(
        boundary.map(([lng, lat]) => [lng + deltaLng, lat + deltaLat]),
      );
      const polygon = L.polygon(
        geometry.geometry.coordinates[0].map(
          ([lng, lat]) => [lat, lng] as [number, number],
        ),
        {
          color: "#2563EB",
          weight: 2,
          opacity: 0.95,
          fillColor: "#2563EB",
          fillOpacity: 0.18,
        },
      ).addTo(map);
      polygonRef.current = polygon;
      map.fitBounds(polygon.getBounds().pad(0.35), { maxZoom: 19 });
      return;
    }

    map.setView(coordinates, 14);
  }, [boundary, coordinates, latitude, longitude]);

  if (latitude === null || longitude === null) {
    return (
      <div
        className={cn(
          "flex h-64 items-center justify-center rounded-card bg-primary-container text-sm text-muted",
          className,
        )}
        role="note"
      >
        موقعیت دقیق ملک در دسترس نیست.
      </div>
    );
  }

  return (
    <div className={cn("relative h-64 w-full overflow-hidden rounded-card", className)}>
      <div
        ref={containerRef}
        className="amlak-map h-full w-full"
        role="application"
        aria-label={`نقشه موقعیت ملک: ${title}`}
      />
      {usingFallback ? (
        <div
          className="absolute bottom-2 start-2 z-[1000] rounded-md bg-surface/95 px-2 py-1 text-[10px] text-muted shadow"
          role="status"
          aria-live="polite"
        >
          استفاده از نقشه پشتیبان
        </div>
      ) : null}
    </div>
  );
}
