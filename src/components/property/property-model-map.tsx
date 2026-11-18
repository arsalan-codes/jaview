"use client";

import "maplibre-gl/dist/maplibre-gl.css";

import dynamic from "next/dynamic";
import * as React from "react";
import {
  Box,
  Compass,
  Eye,
  EyeOff,
  Home,
  Layers,
  Minus,
  Plus,
} from "lucide-react";

import { DEFAULT_MAP_CENTER, PROPERTY_3D_PITCH } from "@/config/map";
import type { BoundaryPoint } from "@/lib/geo/boundary";
import {
  MapManager,
  defaultAllowedModelHosts,
  type Bounds,
  type Model3DConfig,
} from "@/lib/map3d";
import { placementFromRow, toModelBoundingBox } from "@/lib/map3d/placement";
import { cn } from "@/lib/utils";

/**
 * Visitor-facing 3D map for one property (spec §11).
 *
 * The listing's confirmed placement is loaded into the shared MapLibre
 * canvas and the camera flies to the *real* coordinates at a
 * street-level angle (≈55°). The controls cover exactly what a visitor
 * needs — return to the property, show/hide the model, street/satellite,
 * plus zoom, bearing and pitch — and nothing here owns a camera of its
 * own: every movement goes through the manager, which shares the map.
 *
 * Failure stays local. If WebGL is missing the 2D Leaflet map takes
 * over, and if the GLB itself will not load only a footnote appears —
 * the tiles, the panning and the rest of the page keep working.
 *
 * Loaded through `property-model-map-lazy` (`ssr: false`), so MapLibre
 * never enters the server bundle.
 */

const MapView = dynamic(() => import("./map-view").then((m) => m.MapView), {
  ssr: false,
  loading: () => (
    <div className="h-72 w-full animate-pulse rounded-card bg-muted/10" />
  ),
});

/** The shape `getPropertyModel(slug)` hands to this component. */
export type PropertyModelData = {
  latitude: number | null;
  longitude: number | null;
  /** Confirmed placement only — an unconfirmed one never reaches a visitor. */
  placement: {
    anchorType: string;
    anchorPoint?: unknown;
    unitCorrection: string;
    scale: number;
    headingDegrees: number;
    frontAxis: string;
    elevationOffset: number;
    eastOffset: number;
    northOffset: number;
    transformVersion?: number;
    asset: { url: string; boundingBox?: unknown } | null;
  } | null;
};

const STREET_PROVIDER = "jaview-map";
const SATELLITE_PROVIDER = "satellite-imagery";
const MODEL_LAYER_ID = "property-model";

function ControlButton({
  label,
  onClick,
  active,
  disabled,
  children,
}: {
  label: string;
  onClick: () => void;
  active?: boolean;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      aria-label={label}
      aria-pressed={active}
      disabled={disabled}
      className={cn(
        "flex size-10 items-center justify-center rounded-xl border border-white/15",
        "bg-surface/90 text-foreground shadow-card backdrop-blur transition-colors",
        "hover:bg-surface disabled:cursor-not-allowed disabled:opacity-40",
        active && "border-accent-600 bg-accent-600 text-white hover:bg-accent-600",
      )}
    >
      {children}
    </button>
  );
}

export function PropertyModelMap({
  model,
  title,
  className,
  boundary = null,
}: {
  model: PropertyModelData;
  title: string;
  className?: string;
  /** Hand-drawn footprint, shown by the 2D fallback map. */
  boundary?: BoundaryPoint[] | null;
}) {
  const [supported] = React.useState(() => MapManager.isSupported());
  const containerRef = React.useRef<HTMLDivElement>(null);
  const managerRef = React.useRef<MapManager | null>(null);

  const [ready, setReady] = React.useState(false);
  const [modelShown, setModelShown] = React.useState(true);
  const [is3D, setIs3D] = React.useState(true);
  const [satellite, setSatellite] = React.useState(false);
  // Bumped to re-create the map after a fatal style failure.
  const [retryKey, setRetryKey] = React.useState(0);
  // Two independent async tracks, each with its own honest status: the
  // style comes from the network, the GLB after it. A visitor staring at
  // a blank canvas deserves to know which one is still working.
  const [mapStatus, setMapStatus] = React.useState<
    "loading" | "ready" | "error"
  >("loading");
  const [modelStatus, setModelStatus] = React.useState<
    "idle" | "loading" | "ready" | "error"
  >("idle");

  const placementRow = model.placement;
  const assetUrl = placementRow?.asset?.url ?? null;

  const latitude = model.latitude;
  const longitude = model.longitude;
  const hasPoint =
    typeof latitude === "number" &&
    typeof longitude === "number" &&
    Number.isFinite(latitude) &&
    Number.isFinite(longitude);

  const placement = React.useMemo(
    () => (placementRow ? placementFromRow(placementRow) : null),
    [placementRow],
  );
  const boundingBox = React.useMemo(
    () => toModelBoundingBox(placementRow?.asset?.boundingBox),
    [placementRow],
  );
  const boundaryBounds = React.useMemo<Bounds | null>(() => {
    if (!boundary || boundary.length < 3) return null;
    let minLng = Number.POSITIVE_INFINITY;
    let minLat = Number.POSITIVE_INFINITY;
    let maxLng = Number.NEGATIVE_INFINITY;
    let maxLat = Number.NEGATIVE_INFINITY;
    for (const [lng, lat] of boundary) {
      if (!Number.isFinite(lng) || !Number.isFinite(lat)) return null;
      minLng = Math.min(minLng, lng);
      minLat = Math.min(minLat, lat);
      maxLng = Math.max(maxLng, lng);
      maxLat = Math.max(maxLat, lat);
    }
    return [
      [minLng, minLat],
      [maxLng, maxLat],
    ];
  }, [boundary]);

  /* ---------------------------------------------------------------- */
  /* Map lifecycle                                                     */
  /* ---------------------------------------------------------------- */

  React.useEffect(() => {
    if (!supported || !containerRef.current || managerRef.current) return;

    const start: [number, number] = hasPoint
      ? [longitude as number, latitude as number]
      : [DEFAULT_MAP_CENTER.lng, DEFAULT_MAP_CENTER.lat];

    const manager = new MapManager({
      container: containerRef.current,
      center: start,
      zoom: 16,
      allowedModelHosts: defaultAllowedModelHosts(),
      onEvent: (event) => {
        if (event.type === "ready") {
          setReady(true);
          setMapStatus("ready");
        }
        if (event.type === "model-loading" && event.id === MODEL_LAYER_ID) {
          setModelStatus("loading");
        }
        if (event.type === "model-loaded" && event.id === MODEL_LAYER_ID) {
          setModelStatus("ready");
        }
        if (event.type === "error") {
          if (event.error.code === "style-failed") {
            setMapStatus("error");
          }
          if (event.error.code === "model-failed") {
            // Keep the map; only the footnote below changes.
            setModelStatus("error");
          }
        }
      },
    });
    manager.init();
    managerRef.current = manager;

    return () => {
      manager.destroy();
      managerRef.current = null;
      setReady(false);
    };
    // Mount-scoped: coordinates on a listing page never change;
    // retryKey forces a clean re-create after a style failure.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [supported, retryKey]);

  /* ---------------------------------------------------------------- */
  /* Listing footprint + initial framing                               */
  /* ---------------------------------------------------------------- */

  React.useEffect(() => {
    if (!ready) return;
    managerRef.current?.setPropertyFootprint(boundary ?? null);
  }, [ready, boundary]);

  React.useEffect(() => {
    if (!ready || !hasPoint) return;
    const manager = managerRef.current;
    if (!manager) return;
    if (boundaryBounds) {
      manager.focusBounds(boundaryBounds, {
        padding: 64,
        pitch: PROPERTY_3D_PITCH,
        bearing: 0,
        maxZoom: 18,
      });
      return;
    }
    manager.flyToCoordinate(
      [longitude as number, latitude as number],
      17,
      { pitch: PROPERTY_3D_PITCH, bearing: 0 },
    );
  }, [ready, hasPoint, latitude, longitude, boundaryBounds]);

  /* ---------------------------------------------------------------- */
  /* Model (re-applied on every visibility/transform change)           */
  /* ---------------------------------------------------------------- */

  React.useEffect(() => {
    if (!ready || !assetUrl || !placement || !hasPoint) return;
    const config: Model3DConfig = {
      id: MODEL_LAYER_ID,
      modelUrl: assetUrl,
      longitude: longitude as number,
      latitude: latitude as number,
      placement,
      boundingBox,
      visible: modelShown,
    };
    // The layer announces model-loading / model-loaded itself, so only a
    // real fetch flips the note — a visibility toggle cannot resurrect it.
    void managerRef.current?.setModelPlacement(config);
  }, [
    ready,
    assetUrl,
    placement,
    boundingBox,
    modelShown,
    hasPoint,
    latitude,
    longitude,
  ]);

  /* ---------------------------------------------------------------- */
  /* Controls                                                          */
  /* ---------------------------------------------------------------- */

  function flyToProperty() {
    if (!hasPoint) return;
    if (boundaryBounds) {
      managerRef.current?.focusBounds(boundaryBounds, {
        padding: 64,
        pitch: PROPERTY_3D_PITCH,
        bearing: 0,
        maxZoom: 18,
      });
      return;
    }
    managerRef.current?.flyToCoordinate(
      [longitude as number, latitude as number],
      17,
      { pitch: PROPERTY_3D_PITCH, bearing: 0 },
    );
  }

  function toggleModel() {
    // Re-applying after a failed load retries it: the layer no longer
    // has the id, so it falls back to a fresh load. The model effect
    // flips the status back to «loading» when that happens.
    setModelShown((shown) => !shown);
  }

  function toggleStyle() {
    const next = !satellite;
    setSatellite(next);
    // The map goes blank until the new style answers — say so.
    setMapStatus("loading");
    managerRef.current?.setStyle(next ? SATELLITE_PROVIDER : STREET_PROVIDER);
  }

  function togglePitch() {
    const next = !is3D;
    setIs3D(next);
    // Drives both the camera pitch and the 3D-building visibility.
    managerRef.current?.set3DMode(next);
  }

  /* No WebGL (and no model to speak of): the 2D map still works. */
  if (!supported) {
    return (
      <MapView
        latitude={hasPoint ? (latitude as number) : null}
        longitude={hasPoint ? (longitude as number) : null}
        boundary={boundary}
        title={title}
        className={className}
      />
    );
  }

  /* ---------------------------------------------------------------- */
  /* Render                                                            */
  /* ---------------------------------------------------------------- */

  return (
    <div className={cn("relative overflow-hidden rounded-card", className)}>
      <div
        ref={containerRef}
        dir="ltr"
        // MapLibre’s own stylesheet sets `position: relative` on this
        // element, which overrides Tailwind’s `absolute` depending on
        // stylesheet order and collapsed the map to zero height. The
        // container is sized by its parent instead, so it needs no
        // absolute positioning at all.
        className="relative h-full w-full"
        aria-label={`نقشه سه‌بعدی ${title}`}
      />

      {/* Controls: primary actions at the visual start, camera at the end. */}
      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-2 p-2">
        <div className="pointer-events-auto flex flex-col gap-1.5">
          <ControlButton label="بازگشت به ملک" onClick={flyToProperty} disabled={!ready}>
            <Home className="size-4.5" aria-hidden="true" />
          </ControlButton>
          <ControlButton
            label={modelShown ? "پنهان‌کردن مدل سه‌بعدی" : "نمایش مدل سه‌بعدی"}
            onClick={toggleModel}
            active={!modelShown}
            disabled={!assetUrl}
          >
            {modelShown ? (
              <Eye className="size-4.5" aria-hidden="true" />
            ) : (
              <EyeOff className="size-4.5" aria-hidden="true" />
            )}
          </ControlButton>
          <ControlButton
            label={satellite ? "نمای خیابان" : "نمای ماهواره‌ای"}
            onClick={toggleStyle}
            active={satellite}
            disabled={!ready}
          >
            <Layers className="size-4.5" aria-hidden="true" />
          </ControlButton>
        </div>

        <div className="pointer-events-auto flex flex-col gap-1.5">
          <ControlButton
            label="بزرگ‌نمایی"
            onClick={() => managerRef.current?.map?.zoomIn()}
            disabled={!ready}
          >
            <Plus className="size-4.5" aria-hidden="true" />
          </ControlButton>
          <ControlButton
            label="کوچک‌نمایی"
            onClick={() => managerRef.current?.map?.zoomOut()}
            disabled={!ready}
          >
            <Minus className="size-4.5" aria-hidden="true" />
          </ControlButton>
          <ControlButton
            label="بازگشت به شمال"
            onClick={() =>
              managerRef.current?.map?.easeTo({ bearing: 0, duration: 300 })
            }
            disabled={!ready}
          >
            <Compass className="size-4.5" aria-hidden="true" />
          </ControlButton>
          <ControlButton
            label={is3D ? "نمای دوبعدی" : "نمای سه‌بعدی"}
            onClick={togglePitch}
            active={!is3D}
            disabled={!ready}
          >
            {is3D ? (
              <Box className="size-4.5" aria-hidden="true" />
            ) : (
              <Layers className="size-4.5" aria-hidden="true" />
            )}
          </ControlButton>
        </div>
      </div>

      {/* Status notes — one honest line about whichever track is still
          working (or stopped working), never a silent blank canvas. */}
      {mapStatus === "loading" ? (
        <p className="pointer-events-none absolute inset-x-0 bottom-9 mx-auto w-fit rounded-full bg-surface/95 px-3 py-1.5 text-[11px] font-bold text-muted shadow-card">
          در حال بارگذاری نقشه…
        </p>
      ) : mapStatus === "error" ? (
        <button
          type="button"
          onClick={() => {
            setMapStatus("loading");
            setModelStatus("idle");
            setReady(false);
            setRetryKey((key) => key + 1);
          }}
          className="pointer-events-auto absolute inset-x-0 bottom-9 mx-auto w-fit rounded-full bg-surface/95 px-3 py-1.5 text-[11px] font-bold text-danger shadow-card transition-colors hover:bg-surface"
        >
          بارگذاری نقشه ناموفق بود؛ اتصال اینترنت را بررسی کنید. تلاش
          دوباره
        </button>
      ) : modelStatus === "loading" ? (
        <p className="pointer-events-none absolute inset-x-0 bottom-9 mx-auto w-fit rounded-full bg-surface/95 px-3 py-1.5 text-[11px] font-bold text-muted shadow-card">
          در حال بارگذاری مدل سه‌بعدی…
        </p>
      ) : modelStatus === "error" && modelShown ? (
        /* One failing model must not take the map with it. */
        <p className="pointer-events-none absolute inset-x-0 bottom-9 mx-auto w-fit rounded-full bg-surface/95 px-3 py-1.5 text-[11px] font-bold text-danger shadow-card">
          بارگذاری مدل سه‌بعدی ناموفق بود؛ با تغییر نمایش، دوباره تلاش
          می‌شود.
        </p>
      ) : null}
    </div>
  );
}
