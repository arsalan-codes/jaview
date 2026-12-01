"use client";

import "maplibre-gl/dist/maplibre-gl.css";

import {
  AttributionControl,
  type GeoJSONSource,
  LngLatBounds,
  Map as MapLibreMap,
  Marker,
  NavigationControl,
  ScaleControl,
} from "maplibre-gl";
import type {
  Feature,
  FeatureCollection,
  LineString,
  Polygon,
} from "geojson";
import * as React from "react";
import {
  Check,
  Crosshair,
  PencilLine,
  Trash2,
  Undo2,
  X,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { DEFAULT_CITY_ZOOM, DEFAULT_MAP_CENTER } from "@/config/map";
import {
  boundaryAreaSquareMetres,
  boundaryCentroid,
  boundaryPolygonFeature,
  followPinWithBoundary,
  MAX_BOUNDARY_POINTS,
  MIN_BOUNDARY_AREA_M2,
  MIN_BOUNDARY_POINTS,
  translateBoundary,
  type BoundaryPoint,
} from "@/lib/geo/boundary";
import { formatNumber, toPersianDigits } from "@/lib/format";
import { detectWebGLSupport } from "@/lib/map3d/capabilities";
import { getMapProvider } from "@/lib/map3d/provider";
import { ensureWorkerUrl } from "@/lib/map3d/worker";
import { cn } from "@/lib/utils";

/**
 * Interactive location picker used by the listing form's «موقعیت» step.
 *
 * The pin (`latitude`/`longitude`) and the optional footprint
 * (`boundary`) are controlled by the form and are the single source of
 * truth — this component only reads them and reports edits, so the
 * map, the manual coordinate inputs and the saved listing can never
 * drift apart.
 *
 * Two ways to mark a property:
 *
 *  - **Pin** — click the map or drag the teardrop. With a footprint
 *    already drawn, the whole highlight travels with the pin.
 *  - **Footprint** — «ترسیم محدوده» starts a polygon: click each
 *    corner, double-click (or «پایان ترسیم») to close it. The ring is
 *    filled with the brand accent, its corners stay draggable, and the
 *    pin snaps to the area-weighted centroid. The approximate area is
 *    shown live so the drawn shape can be sanity-checked.
 *
 * Tiles are OpenFreeMap (MapLibre only, no paid provider) and the OSM
 * attribution stays visible. Without WebGL the map is replaced by a
 * hint; the manual inputs keep the step usable.
 */

type Mode = "point" | "draw" | "edit";
type LngLat = { lng: number; lat: number };

const BOUNDARY_SOURCE = "property-boundary";
const DRAFT_FILL_SOURCE = "property-boundary-draft-fill";
const DRAFT_LINE_SOURCE = "property-boundary-draft-line";

type Props = {
  latitude: number | null;
  longitude: number | null;
  /** Optional hand-drawn footprint, `[lng, lat]` per corner. */
  boundary?: BoundaryPoint[] | null;
  onChange: (latitude: number, longitude: number) => void;
  /** Called with the new ring, or `null` when the highlight is cleared. */
  onBoundaryChange: (boundary: BoundaryPoint[] | null) => void;
  className?: string;
  /**
   * Where the map should sit for the selected city (from the form's
   * province/city selects). When it changes the map flies there, so the
   * «موقعیت» step always opens on the city the user actually chose.
   */
  center?: { lng: number; lat: number };
};

function emptyCollection(): FeatureCollection {
  return { type: "FeatureCollection", features: [] };
}

function lineFeature(points: readonly BoundaryPoint[]): Feature<LineString> {
  return {
    type: "Feature",
    properties: {},
    geometry: {
      type: "LineString",
      coordinates: points.map(([lng, lat]) => [lng, lat]),
    },
  };
}

function draftFill(
  points: readonly BoundaryPoint[],
  cursor: BoundaryPoint | null,
): Feature<Polygon> | FeatureCollection {
  const ring = cursor ? [...points, cursor] : [...points];
  if (ring.length < MIN_BOUNDARY_POINTS) return emptyCollection();
  return boundaryPolygonFeature(ring) as Feature<Polygon>;
}

/** The traversed path plus the closing edge back to the first corner. */
function draftLines(
  points: readonly BoundaryPoint[],
  cursor: BoundaryPoint | null,
): FeatureCollection<LineString> {
  const path = cursor ? [...points, cursor] : [...points];
  const features: Feature<LineString>[] = [];
  if (path.length >= 2) {
    features.push(lineFeature(path));
    features.push(lineFeature([path[path.length - 1], path[0]]));
  }
  return { type: "FeatureCollection", features };
}

function setSourceData(map: MapLibreMap, id: string, data: unknown) {
  const source = map.getSource(id) as GeoJSONSource | undefined;
  source?.setData(data as never);
}

/** Draw the layers once, on the map's first `load`. */
function addBoundaryLayers(map: MapLibreMap) {
  map.addSource(BOUNDARY_SOURCE, { type: "geojson", data: emptyCollection() });
  map.addLayer({
    id: `${BOUNDARY_SOURCE}-fill`,
    type: "fill",
    source: BOUNDARY_SOURCE,
    paint: { "fill-color": "#2563EB", "fill-opacity": 0.16 },
  });
  map.addLayer({
    id: `${BOUNDARY_SOURCE}-line`,
    type: "line",
    source: BOUNDARY_SOURCE,
    paint: {
      "line-color": "#2563EB",
      "line-width": 2.5,
      "line-opacity": 0.95,
    },
  });

  map.addSource(DRAFT_FILL_SOURCE, {
    type: "geojson",
    data: emptyCollection(),
  });
  map.addLayer({
    id: `${DRAFT_FILL_SOURCE}-layer`,
    type: "fill",
    source: DRAFT_FILL_SOURCE,
    paint: { "fill-color": "#0D9488", "fill-opacity": 0.12 },
  });

  map.addSource(DRAFT_LINE_SOURCE, {
    type: "geojson",
    data: emptyCollection(),
  });
  map.addLayer({
    id: `${DRAFT_LINE_SOURCE}-layer`,
    type: "line",
    source: DRAFT_LINE_SOURCE,
    paint: {
      "line-color": "#0D9488",
      "line-width": 2,
      "line-dasharray": [2, 1.5],
    },
  });
}

function pinElement(): HTMLDivElement {
  const el = document.createElement("div");
  el.setAttribute("aria-hidden", "true");
  el.style.cssText = [
    "width:18px",
    "height:18px",
    "background:#2563EB",
    "border:2.5px solid #fff",
    "border-radius:50% 50% 50% 0",
    "transform:rotate(-45deg)",
    "box-shadow:0 2px 6px rgba(0,0,0,.45)",
    "cursor:grab",
  ].join(";");
  return el;
}

function cornerElement(index: number): HTMLDivElement {
  const el = document.createElement("div");
  el.setAttribute("aria-hidden", "true");
  el.title = `گوشه ${toPersianDigits(index + 1)}`;
  el.style.cssText = [
    "width:16px",
    "height:16px",
    "background:#fff",
    "border:3px solid #2563EB",
    "border-radius:9999px",
    "box-shadow:0 1px 5px rgba(0,0,0,.35)",
    "cursor:grab",
    "touch-action:none",
  ].join(";");
  return el;
}

export function LocationPicker({
  latitude,
  longitude,
  boundary = null,
  onChange,
  onBoundaryChange,
  className,
  center,
}: Props) {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const mapRef = React.useRef<MapLibreMap | null>(null);
  const pinRef = React.useRef<Marker | null>(null);
  const handlesRef = React.useRef<Marker[]>([]);
  const pinDragStartRef = React.useRef<LngLat | null>(null);

  // Latest callbacks/props without re-creating the map on every render.
  const onChangeRef = React.useRef(onChange);
  const onBoundaryChangeRef = React.useRef(onBoundaryChange);
  const boundaryRef = React.useRef<BoundaryPoint[] | null>(boundary);
  const modeRef = React.useRef<Mode>("point");
  const draftRef = React.useRef<BoundaryPoint[]>([]);
  const cursorRef = React.useRef<BoundaryPoint | null>(null);
  const rafRef = React.useRef<number | null>(null);

  React.useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);
  React.useEffect(() => {
    onBoundaryChangeRef.current = onBoundaryChange;
  }, [onBoundaryChange]);
  React.useEffect(() => {
    boundaryRef.current = boundary ?? null;
  }, [boundary]);

  const hasPoint =
    typeof latitude === "number" &&
    typeof longitude === "number" &&
    Number.isFinite(latitude) &&
    Number.isFinite(longitude);
  const hasBoundary = Array.isArray(boundary) && boundary.length >= 3;
  const areaM2 = hasBoundary ? boundaryAreaSquareMetres(boundary) : null;

  const [supported] = React.useState(() => detectWebGLSupport());
  const [ready, setReady] = React.useState(false);
  const [mode, setMode] = React.useState<Mode>("point");
  const [draftCount, setDraftCount] = React.useState(0);
  const [error, setError] = React.useState<string | null>(null);

  const changeMode = React.useCallback((next: Mode) => {
    modeRef.current = next;
    setMode(next);
    const map = mapRef.current;
    if (!map) return;
    const canvas = map.getCanvas();
    canvas.style.cursor =
      next === "draw" ? "crosshair" : next === "edit" ? "default" : "grab";
    if (next === "draw") map.doubleClickZoom.disable();
    else map.doubleClickZoom.enable();
  }, [setMode]);

  // Clearing the ring (e.g. switching city) must not leave the UI stuck
  // in corner-editing mode with nothing to edit.
  React.useEffect(() => {
    if (!boundary && modeRef.current === "edit") changeMode("point");
  }, [boundary, changeMode]);

  const updateDraft = React.useCallback(() => {
    const map = mapRef.current;
    if (!map) return;
    if (modeRef.current !== "draw") {
      setSourceData(map, DRAFT_FILL_SOURCE, emptyCollection());
      setSourceData(map, DRAFT_LINE_SOURCE, emptyCollection());
      return;
    }
    const points = draftRef.current;
    const cursor = cursorRef.current;
    setSourceData(map, DRAFT_FILL_SOURCE, draftFill(points, cursor));
    setSourceData(map, DRAFT_LINE_SOURCE, draftLines(points, cursor));
  }, []);

  /** Point-mode click: move the pin, carrying the footprint with it. */
  const placePoint = React.useCallback((lng: number, lat: number) => {
    const current = boundaryRef.current;
    if (current) {
      const centroid = boundaryCentroid(current);
      if (centroid) {
        const next = translateBoundary(
          current,
          lng - centroid[0],
          lat - centroid[1],
        );
        boundaryRef.current = next;
        onBoundaryChangeRef.current(next);
        const map = mapRef.current;
        if (map) {
          setSourceData(
            map,
            BOUNDARY_SOURCE,
            boundaryPolygonFeature(next),
          );
        }
      }
    }
    onChangeRef.current(lat, lng);
  }, []);

  const addDraftPoint = React.useCallback((point: BoundaryPoint) => {
    const points = draftRef.current;
    const previous = points.at(-1);
    // A double-click produces a second click at the same spot; ignoring
    // exact duplicates keeps the ring clean without delaying clicks.
    if (
      previous &&
      Math.abs(previous[0] - point[0]) < 1e-9 &&
      Math.abs(previous[1] - point[1]) < 1e-9
    ) {
      return;
    }
    if (points.length >= MAX_BOUNDARY_POINTS) {
      setError(
        `حداکثر ${toPersianDigits(MAX_BOUNDARY_POINTS)} گوشه برای محدوده مجاز است؛ با «پایان ترسیم» ادامه دهید.`,
      );
      return;
    }
    draftRef.current = [...points, point];
    cursorRef.current = point;
    setDraftCount(draftRef.current.length);
    setError(null);
    updateDraft();
  }, [updateDraft]);

  const undoDraftPoint = React.useCallback(() => {
    if (draftRef.current.length === 0) return;
    draftRef.current = draftRef.current.slice(0, -1);
    cursorRef.current = draftRef.current.at(-1) ?? null;
    setDraftCount(draftRef.current.length);
    setError(null);
    updateDraft();
  }, [updateDraft]);

  const finishDrawing = React.useCallback(() => {
    if (modeRef.current !== "draw") return;
    const points = draftRef.current;
    if (points.length < MIN_BOUNDARY_POINTS) {
      setError("برای بستن محدوده حداقل سه گوشه انتخاب کنید.");
      return;
    }
    if (boundaryAreaSquareMetres(points) < MIN_BOUNDARY_AREA_M2) {
      setError(
        "محدوده ترسیم‌شده بسیار کوچک یا خطی است؛ گوشه‌ها را با فاصلهٔ بیشتر انتخاب کنید.",
      );
      return;
    }

    draftRef.current = [];
    cursorRef.current = null;
    setDraftCount(0);
    setError(null);
    updateDraft();
    boundaryRef.current = points;
    onBoundaryChangeRef.current(points);
    const map = mapRef.current;
    if (map) setSourceData(map, BOUNDARY_SOURCE, boundaryPolygonFeature(points));

    const centroid = boundaryCentroid(points);
    if (centroid) onChangeRef.current(centroid[1], centroid[0]);
    changeMode("edit");
  }, [changeMode, updateDraft]);

  const beginDrawing = React.useCallback(() => {
    const map = mapRef.current;
    if (!map) return;
    // A plot is a few pixels wide at city zoom; start the drawing at
    // street level, keeping the current map centre when no pin exists.
    const pin = pinRef.current?.getLngLat();
    map.flyTo({
      center: pin ?? map.getCenter(),
      zoom: Math.max(map.getZoom(), 16.5),
      duration: 500,
    });
    draftRef.current = [];
    cursorRef.current = null;
    setDraftCount(0);
    setError(null);
    updateDraft();
    changeMode("draw");
  }, [changeMode, updateDraft]);

  const cancelDrawing = React.useCallback(() => {
    draftRef.current = [];
    cursorRef.current = null;
    setDraftCount(0);
    setError(null);
    updateDraft();
    changeMode(boundaryRef.current ? "edit" : "point");
  }, [changeMode, updateDraft]);

  const startEditing = React.useCallback(() => {
    setError(null);
    changeMode("edit");
  }, [changeMode]);

  const finishEditing = React.useCallback(() => {
    changeMode("point");
  }, [changeMode]);

  const clearBoundary = React.useCallback(() => {
    boundaryRef.current = null;
    onBoundaryChangeRef.current(null);
    const map = mapRef.current;
    if (map) setSourceData(map, BOUNDARY_SOURCE, emptyCollection());
    handlesRef.current.forEach((marker) => marker.remove());
    handlesRef.current = [];
    setError(null);
    changeMode("point");
  }, [changeMode]);

  const removeLastCorner = React.useCallback(() => {
    const current = boundaryRef.current;
    if (!current || current.length <= MIN_BOUNDARY_POINTS) return;
    const next = current.slice(0, -1);
    if (boundaryAreaSquareMetres(next) < MIN_BOUNDARY_AREA_M2) {
      setError(
        "حذف این گوشه محدوده را خطی می‌کند؛ ابتدا گوشهٔ دیگری اضافه یا جابه‌جا کنید.",
      );
      return;
    }
    boundaryRef.current = next;
    onBoundaryChangeRef.current(next);
    const centroid = boundaryCentroid(next);
    if (centroid) onChangeRef.current(centroid[1], centroid[0]);
    const map = mapRef.current;
    if (map) setSourceData(map, BOUNDARY_SOURCE, boundaryPolygonFeature(next));
  }, []);

  // ---------------------------------------------------------------------
  // Map lifecycle
  // ---------------------------------------------------------------------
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
    map.addControl(new NavigationControl({ showCompass: false }), "top-right");
    map.addControl(
      new ScaleControl({ maxWidth: 80, unit: "metric" }),
      "bottom-left",
    );
    let attributionControl = new AttributionControl({
      compact: true,
      customAttribution: provider.attribution,
    });
    map.addControl(attributionControl, "bottom-right");

    let styleLoaded = false;
    let fallbackAttempted = false;
    let styleRetryAttempt = 0;
    let styleRetryTimer: ReturnType<typeof setTimeout> | null = null;

    map.on("error", (event) => {
      if (styleLoaded) return;
      const detail =
        event.error instanceof Error ? event.error.message : "خطای ارتباط با سرویس نقشه";
      if (styleRetryTimer !== null) return;
      if (styleRetryAttempt >= 2) {
        if (!fallbackAttempted && provider.fallback) {
          fallbackAttempted = true;
          setError("نقشه اصلی در دسترس نیست؛ نقشه پشتیبان بارگذاری می‌شود.");
          try {
            map.removeControl(attributionControl);
            attributionControl = new AttributionControl({
              compact: true,
              customAttribution: provider.fallback.attribution,
            });
            map.addControl(attributionControl, "bottom-right");
            map.setStyle(provider.fallback.styleUrl);
          } catch {
            setError("بارگذاری نقشه پشتیبان ناموفق بود. اتصال اینترنت را بررسی کنید.");
          }
          return;
        }
        setError("بارگذاری نقشه انجام نشد. اتصال اینترنت را بررسی کنید و دوباره تلاش کنید.");
        return;
      }
      const delay = styleRetryAttempt === 0 ? 1_000 : 3_000;
      styleRetryAttempt += 1;
      setError(`ارتباط با نقشه برقرار نشد؛ تلاش مجدد خودکار انجام می‌شود. (${detail.slice(0, 100)})`);
      styleRetryTimer = setTimeout(() => {
        styleRetryTimer = null;
        if (mapRef.current !== map) return;
        try {
          map.setStyle(provider.styleUrl);
        } catch {
          setError("تلاش مجدد برای بارگذاری نقشه ناموفق بود.");
        }
      }, delay);
    });

    map.on("load", () => {
      styleLoaded = true;
      if (styleRetryTimer !== null) clearTimeout(styleRetryTimer);
      styleRetryTimer = null;
      setError(null);
      addBoundaryLayers(map);
      setReady(true);
    });

    map.on("click", (event) => {
      const currentMode = modeRef.current;
      if (currentMode === "draw") {
        addDraftPoint([event.lngLat.lng, event.lngLat.lat]);
        return;
      }
      if (currentMode === "edit") return;
      placePoint(event.lngLat.lng, event.lngLat.lat);
    });

    map.on("dblclick", (event) => {
      if (modeRef.current !== "draw") return;
      event.preventDefault();
      finishDrawing();
    });

    map.on("contextmenu", (event) => {
      if (modeRef.current !== "draw") return;
      event.preventDefault();
      undoDraftPoint();
    });

    map.on("mousemove", (event) => {
      if (modeRef.current !== "draw") return;
      cursorRef.current = [event.lngLat.lng, event.lngLat.lat];
      if (rafRef.current !== null) return;
      rafRef.current = requestAnimationFrame(() => {
        rafRef.current = null;
        updateDraft();
      });
    });

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || modeRef.current !== "draw") return;
      // Escape belongs to the form while the user is editing one of its
      // fields. Only the map itself (or a neutral target such as the
      // page body) may cancel a drawing.
      const target = event.target as HTMLElement | null;
      if (
        target?.isContentEditable ||
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.tagName === "SELECT"
      ) {
        return;
      }
      cancelDrawing();
    };
    window.addEventListener("keydown", onKeyDown);

    mapRef.current = map;

    return () => {
      window.removeEventListener("keydown", onKeyDown);
      if (styleRetryTimer !== null) clearTimeout(styleRetryTimer);
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      handlesRef.current.forEach((marker) => marker.remove());
      handlesRef.current = [];
      pinRef.current?.remove();
      pinRef.current = null;
      map.remove();
      mapRef.current = null;
      setReady(false);
    };
    // Handlers are stable useCallbacks reading refs; the map is created
    // exactly once per mounted component.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [supported]);

  // When the selected city changes, take the map to that city so the
  // «موقعیت» step always opens where the listing will be. The first run
  // after mount must not override an existing pin: the map was already
  // created at that pin (or framed on its footprint), and flying to the
  // city centre would strand the marker far off-screen.
  const centerKey = center ? `${center.lng},${center.lat}` : "";
  const lastCenterKey = React.useRef<string | null>(null);
  React.useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map || !centerKey) return;
    if (lastCenterKey.current === centerKey) return;
    const firstRun = lastCenterKey.current === null;
    lastCenterKey.current = centerKey;
    if (firstRun && hasPoint) return;
    const [lng, lat] = centerKey.split(",").map(Number);
    map.flyTo({ center: [lng, lat], zoom: DEFAULT_CITY_ZOOM });
  }, [ready, centerKey, hasPoint]);

  // Mirror the committed ring into the map and show corner handles only
  // while editing. Parent updates are the single source of truth.
  React.useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map) return;

    setSourceData(
      map,
      BOUNDARY_SOURCE,
      boundary ? boundaryPolygonFeature(boundary) : emptyCollection(),
    );

    handlesRef.current.forEach((marker) => marker.remove());
    handlesRef.current = [];

    if (mode !== "edit" || !boundary) return;

    boundary.forEach((point, index) => {
      const marker = new Marker({
        element: cornerElement(index),
        anchor: "center",
        draggable: true,
      })
        .setLngLat(point)
        .addTo(map);

      marker.on("drag", () => {
        const position = marker.getLngLat();
        const next = boundary.map((item, itemIndex) =>
          itemIndex === index
            ? ([position.lng, position.lat] as BoundaryPoint)
            : item,
        );
        setSourceData(map, BOUNDARY_SOURCE, boundaryPolygonFeature(next));
        const centroid = boundaryCentroid(next);
        if (centroid) pinRef.current?.setLngLat(centroid);
      });

      marker.on("dragend", () => {
        const position = marker.getLngLat();
        const next = boundary.map((item, itemIndex) =>
          itemIndex === index
            ? ([position.lng, position.lat] as BoundaryPoint)
            : item,
        );
        if (boundaryAreaSquareMetres(next) < MIN_BOUNDARY_AREA_M2) {
          // Revert a degenerate drag instead of persisting a broken ring.
          setSourceData(map, BOUNDARY_SOURCE, boundaryPolygonFeature(boundary));
          marker.setLngLat(point);
          setError(
            "این جابه‌جایی محدوده را خطی می‌کند؛ گوشه را داخل محدوده نگه دارید.",
          );
          return;
        }
        setError(null);
        boundaryRef.current = next;
        onBoundaryChangeRef.current(next);
        const centroid = boundaryCentroid(next);
        if (centroid) onChangeRef.current(centroid[1], centroid[0]);
      });

      handlesRef.current.push(marker);
    });
  }, [ready, boundary, mode]);

  // On the edit screen the listing already has a footprint — open framed
  // on it instead of dropping the user at a city-level zoom with a tiny
  // square somewhere off-screen.
  const framedRef = React.useRef(false);
  React.useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map || framedRef.current) return;
    if (!boundary || boundary.length < MIN_BOUNDARY_POINTS) return;
    framedRef.current = true;
    const bounds = new LngLatBounds();
    boundary.forEach(([lng, lat]) => bounds.extend([lng, lat]));
    map.fitBounds(bounds, { padding: 56, maxZoom: 18, duration: 0 });
  }, [ready, boundary]);

  // Keep the pin in step with the form (map click, drag, manual input).
  React.useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map) return;

    if (!hasPoint) {
      pinRef.current?.remove();
      pinRef.current = null;
      return;
    }

    const lngLat: [number, number] = [longitude as number, latitude as number];

    if (!pinRef.current) {
      const marker = new Marker({
        element: pinElement(),
        anchor: "bottom",
        draggable: true,
      })
        .setLngLat(lngLat)
        .addTo(map);
      marker.on("dragstart", () => {
        pinDragStartRef.current = marker.getLngLat();
      });
      marker.on("drag", () => {
        // Preview the whole footprint following the pin; the committed
        // state only changes once the drag ends.
        const point = marker.getLngLat();
        const start = pinDragStartRef.current;
        const current = boundaryRef.current;
        if (!current || !start) return;
        setSourceData(
          map,
          BOUNDARY_SOURCE,
          boundaryPolygonFeature(
            translateBoundary(
              current,
              point.lng - start.lng,
              point.lat - start.lat,
            ),
          ),
        );
      });
      marker.on("dragend", () => {
        const point = marker.getLngLat();
        const start = pinDragStartRef.current;
        pinDragStartRef.current = null;
        const current = boundaryRef.current;
        if (current && start) {
          const next = translateBoundary(
            current,
            point.lng - start.lng,
            point.lat - start.lat,
          );
          boundaryRef.current = next;
          onBoundaryChangeRef.current(next);
        }
        onChangeRef.current(point.lat, point.lng);
      });
      pinRef.current = marker;
      return;
    }

    const current = pinRef.current.getLngLat();
    if (current.lng !== lngLat[0] || current.lat !== lngLat[1]) {
      // A manual coordinate edit moved the pin without touching the
      // ring. Keep the highlight attached by translating it the same
      // amount; a ring that already moved with this pin must not be
      // translated twice.
      const next = followPinWithBoundary(
        boundaryRef.current,
        { latitude: current.lat, longitude: current.lng },
        { latitude: lngLat[1], longitude: lngLat[0] },
      );
      if (next) {
        boundaryRef.current = next;
        onBoundaryChangeRef.current(next);
        setSourceData(map, BOUNDARY_SOURCE, boundaryPolygonFeature(next));
      }
      pinRef.current.setLngLat(lngLat);
    }
  }, [ready, hasPoint, latitude, longitude]);

  // Fly back to the listing's own point — or frame the whole footprint.
  const retryMap = React.useCallback(() => {
    const map = mapRef.current;
    if (!map) return;
    setError(null);
    try {
      map.setStyle(getMapProvider().styleUrl);
    } catch {
      setError("تلاش مجدد برای بارگذاری نقشه ناموفق بود.");
    }
  }, []);

  const flyToPoint = React.useCallback(() => {
    const map = mapRef.current;
    if (!map) return;
    const current = boundaryRef.current;
    if (current && current.length >= MIN_BOUNDARY_POINTS) {
      const bounds = new LngLatBounds();
      current.forEach(([lng, lat]) => bounds.extend([lng, lat]));
      map.fitBounds(bounds, { padding: 56, maxZoom: 18, duration: 700 });
      return;
    }
    const fallback = center ?? DEFAULT_MAP_CENTER;
    map.flyTo({
      center: hasPoint
        ? [longitude as number, latitude as number]
        : [fallback.lng, fallback.lat],
      zoom: DEFAULT_CITY_ZOOM,
    });
  }, [hasPoint, latitude, longitude, center]);

  const hint = !supported
    ? "نقشه تعاملی در این مرورگر در دسترس نیست؛ مختصات را در فیلدهای بالا وارد کنید."
    : mode === "draw"
      ? "روی نقشه کلیک کنید تا گوشه‌های ملک مشخص شود؛ دوبار کلیک = پایان، کلیک راست = حذف آخرین گوشه."
      : mode === "edit"
        ? "گوشه‌های آبی را بکشید تا محدوده دقیق شود؛ با «اتمام ویرایش» از این حالت خارج شوید."
        : hasBoundary
          ? "نشانگر را بکشید تا کل محدوده جابه‌جا شود؛ یا «ویرایش گوشه‌ها» را بزنید."
          : "روی نقشه کلیک کنید تا نشانگر ملک قرار بگیرد، یا محدودهٔ ملک را ترسیم کنید.";

  return (
    <div className={cn("space-y-2", className)}>
      {supported ? (
        <div
          role="toolbar"
          aria-label="ابزار محدودهٔ ملک"
          className="flex flex-wrap items-center gap-2 rounded-xl border border-border-soft bg-surface p-2"
        >
          {mode === "point" ? (
            hasBoundary ? (
              <>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-11"
                  onClick={startEditing}
                  disabled={!ready}
                >
                  <PencilLine aria-hidden="true" />
                  ویرایش گوشه‌ها
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="h-11 text-danger hover:bg-danger/10"
                  onClick={clearBoundary}
                >
                  <Trash2 aria-hidden="true" />
                  پاک کردن محدوده
                </Button>
              </>
            ) : (
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-11"
                onClick={beginDrawing}
                disabled={!ready}
              >
                <PencilLine aria-hidden="true" />
                ترسیم محدودهٔ ملک
              </Button>
            )
          ) : null}

          {mode === "draw" ? (
            <>
              <Button
                type="button"
                size="sm"
                className="h-11"
                onClick={finishDrawing}
                disabled={draftCount < MIN_BOUNDARY_POINTS}
              >
                <Check aria-hidden="true" />
                پایان ترسیم
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-11"
                onClick={undoDraftPoint}
                disabled={draftCount === 0}
              >
                <Undo2 aria-hidden="true" />
                حذف آخرین گوشه
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="h-11"
                onClick={cancelDrawing}
              >
                <X aria-hidden="true" />
                انصراف
              </Button>
              <span
                role="status"
                aria-live="polite"
                className="ms-auto text-xs font-bold text-muted"
              >
                {toPersianDigits(draftCount)} گوشه
              </span>
            </>
          ) : null}

          {mode === "edit" && hasBoundary ? (
            <>
              <Button
                type="button"
                size="sm"
                className="h-11"
                onClick={finishEditing}
              >
                <Check aria-hidden="true" />
                اتمام ویرایش
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-11"
                onClick={removeLastCorner}
                disabled={boundary.length <= MIN_BOUNDARY_POINTS}
              >
                <Undo2 aria-hidden="true" />
                حذف آخرین گوشه
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="h-11 text-danger hover:bg-danger/10"
                onClick={clearBoundary}
              >
                <Trash2 aria-hidden="true" />
                پاک کردن محدوده
              </Button>
            </>
          ) : null}

          {hasBoundary && areaM2 !== null ? (
            <span className="ms-auto rounded-full bg-secondary-container px-3 py-1.5 text-[11px] font-bold text-on-secondary-container">
              مساحت تقریبی: {formatNumber(Math.round(areaM2), { grouping: true })}{" "}
              متر مربع
            </span>
          ) : null}
        </div>
      ) : null}

      <div className="relative">
        <div
          ref={containerRef}
          dir="ltr"
          className="h-72 w-full overflow-hidden rounded-lg border border-border-soft bg-primary-container sm:h-80"
          aria-label="نقشه انتخاب موقعیت ملک"
        />

        {supported ? (
          <button
            type="button"
            onClick={flyToPoint}
            className="absolute start-2 top-2 flex min-h-11 items-center gap-1.5 rounded-md border border-border-soft bg-surface/95 px-2.5 py-1.5 text-xs font-bold text-foreground shadow-card backdrop-blur transition-colors hover:bg-surface"
          >
            <Crosshair className="size-3.5 text-accent-600" aria-hidden="true" />
            بازگشت به ملک
          </button>
        ) : (
          <div className="absolute inset-0 flex items-center justify-center rounded-lg border border-dashed border-border-soft bg-primary-container px-4 text-center text-xs text-muted">
            نقشه تعاملی در این مرورگر در دسترس نیست؛ مختصات را در فیلدهای بالا
            وارد کنید.
          </div>
        )}
      </div>

      <p
        role="status"
        aria-live="polite"
        className="text-[11px] leading-6 text-muted"
      >
        {hint}
      </p>
      {error ? (
        <div role="alert" className="flex flex-wrap items-center gap-2 text-[11px] font-bold leading-6 text-danger">
          <span>{error}</span>
          {supported && !ready ? (
            <Button type="button" size="sm" variant="outline" className="h-9" onClick={retryMap}>
              تلاش دوباره
            </Button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
