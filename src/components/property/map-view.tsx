"use client";

import "leaflet/dist/leaflet.css";

import L from "leaflet";
import * as React from "react";

import { cn } from "@/lib/utils";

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
  title,
  className,
  precise = false,
}: {
  latitude: number | null;
  longitude: number | null;
  title: string;
  className?: string;
  precise?: boolean;
}) {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const mapRef = React.useRef<L.Map | null>(null);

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

    L.tileLayer(tileUrl(), {
      attribution: tileAttribution(),
      maxZoom: 19,
    }).addTo(map);

    L.marker(coordinates)
      .addTo(map)
      .bindPopup(`<div dir="rtl">${title}</div>`);

    return () => {
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Update view when coordinates change.
  React.useEffect(() => {
    mapRef.current?.setView(coordinates, 14);
  }, [coordinates]);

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
    <div
      ref={containerRef}
      className={cn("amlak-map h-64 w-full rounded-card overflow-hidden", className)}
      role="application"
      aria-label={`نقشه موقعیت ملک: ${title}`}
    />
  );
}
