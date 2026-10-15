"use client";

import "maplibre-gl/dist/maplibre-gl.css";

import { AlertTriangle, BookmarkCheck, Compass, Loader2, MapPin, Mountain, StickyNote, X } from "lucide-react";
import Link from "next/link";
import * as React from "react";

import { BuildingPanel, PropertyMiniCard } from "@/components/map3d/building-panel";
import { Map3DControls } from "@/components/map3d/map3d-controls";
import {
  getMapProvider,
  listMapProviders,
  MapManager,
  parsePins,
  PINS_STORAGE_KEY,
  serializePins,
  defaultAllowedModelHosts,
  type BuildingInfo,
  type LngLat,
  type Map3DError,
  type PinnedBuilding,
} from "@/lib/map3d";
import {
  removePinFromServer,
  savedPinToPinnedBuilding,
  savePinToServer,
  type SavedPinDto,
} from "@/lib/saved-buildings-client";
import { toPersianDigits } from "@/lib/format";
import { cn } from "@/lib/utils";

/**
 * Map3D explorer (spec §1/§13/§25) — the React binding of the engine.
 *
 * Owns UI state only; all map behaviour lives in `MapManager` and is
 * consumed through typed events. Responsive: desktop side panels,
 * mobile bottom sheets, never a horizontal overflow.
 */

export type Map3DMarkerInput = {
  id: string;
  longitude: number;
  latitude: number;
  title: string;
  price: string;
  slug: string;
};

export type Map3DQuickPlace = {
  id: string;
  name: string;
  height: number | null;
  center: LngLat;
};

export type Map3DExplorerProps = {
  center: LngLat;
  zoom?: number;
  markers?: Map3DMarkerInput[];
  customBuildings?: unknown;
  quickPlaces?: Map3DQuickPlace[];
  /** Account pins (logged-in users) — server list, synced on changes. */
  initialSavedPins?: SavedPinDto[];
  /** True when the visitor is signed in (enables account sync + notes). */
  syncEnabled?: boolean;
  height?: string;
  /** Top-bar label (defaults to «نقشه سه‌بعدی»). */
  title?: string;
  /** Optional small link rendered in the top bar (e.g. «تغییر شهر»). */
  headerLink?: { href: string; label: string };
};

/** Diff two pin lists and mirror the change onto the account. */
function syncPinDiff(prev: PinnedBuilding[], next: PinnedBuilding[]): void {
  const prevById = new Map(prev.map((pin) => [pin.id, pin]));
  const nextById = new Map(next.map((pin) => [pin.id, pin]));
  for (const pin of next) {
    const old = prevById.get(pin.id);
    if (
      !old ||
      old.note !== pin.note ||
      old.height !== pin.height ||
      old.name !== pin.name ||
      old.kind !== pin.kind
    ) {
      void savePinToServer(pin);
    }
  }
  for (const pin of prev) {
    if (!nextById.has(pin.id)) void removePinFromServer(pin.id);
  }
}

export function Map3DExplorer({
  center,
  zoom = 16.2,
  markers = [],
  customBuildings,
  quickPlaces = [],
  initialSavedPins,
  syncEnabled = false,
  height = "h-[calc(100dvh_-_4rem)]",
  title,
  headerLink,
}: Map3DExplorerProps) {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const managerRef = React.useRef<MapManager | null>(null);
  const [webglSupported] = React.useState(() =>
    MapManager.isSupported(),
  );
  const [retryKey, setRetryKey] = React.useState(0);
  const [ready, setReady] = React.useState(false);
  const [error, setError] = React.useState<Map3DError | null>(null);
  const [slow, setSlow] = React.useState(false);
  const [is3D, setIs3D] = React.useState(false);
  const [buildingsVisible, setBuildingsVisible] = React.useState(true);
  const [buildingsAvailable, setBuildingsAvailable] = React.useState(true);
  const [providerId, setProviderId] = React.useState(
    listMapProviders()[0]?.id ?? "jaview-map",
  );
  const [isFullscreen, setIsFullscreen] = React.useState(false);
  const [terrainOn, setTerrainOn] = React.useState(false);
  const [selectedBuilding, setSelectedBuilding] =
    React.useState<BuildingInfo | null>(null);
  const [selectedPropertyId, setSelectedPropertyId] = React.useState<
    string | null
  >(null);
  // Server ∪ local merge, computed once: the account list is authoritative,
  // guest-made local pins are kept (and later uploaded when sync is on).
  const initialMerge = React.useMemo(() => {
    let localPins: PinnedBuilding[] = [];
    try {
      localPins =
        typeof window === "undefined"
          ? []
          : parsePins(window.localStorage.getItem(PINS_STORAGE_KEY));
    } catch {
      localPins = [];
    }
    const serverPins = (initialSavedPins ?? []).map(savedPinToPinnedBuilding);
    const serverIds = new Set(serverPins.map((pin) => pin.id));
    const localOnly = localPins.filter((pin) => !serverIds.has(pin.id));
    return { merged: [...serverPins, ...localOnly], localOnly };
  }, [initialSavedPins]);

  const [pins, setPins] = React.useState<PinnedBuilding[]>(initialMerge.merged);

  const prevPinsRef = React.useRef<PinnedBuilding[]>(initialMerge.merged);

  const pinsRef = React.useRef(pins);
  React.useEffect(() => {
    pinsRef.current = pins;
  }, [pins]);

  // Persist pins (guarded storage — private mode never throws).
  React.useEffect(() => {
    try {
      window.localStorage.setItem(PINS_STORAGE_KEY, serializePins(pins));
    } catch {
      /* storage unavailable — session-only */
    }
  }, [pins]);

  const markerData = React.useMemo(
    () => new Map(markers.map((marker) => [marker.id, marker])),
    [markers],
  );
  const markerDataRef = React.useRef(markerData);
  React.useEffect(() => {
    markerDataRef.current = markerData;
  }, [markerData]);

  const terrainAvailable = getMapProvider(providerId).terrain != null;
  const selectedProperty = selectedPropertyId
    ? (markerData.get(selectedPropertyId) ?? null)
    : null;

  /* ------------------------------ lifecycle ----------------------------- */

  React.useEffect(() => {
    const container = containerRef.current;
    if (!container || !webglSupported) return;

    const manager = new MapManager({
      container,
      center,
      zoom,
      providerId,
      customBuildings,
      allowedModelHosts: defaultAllowedModelHosts(),
      markers: markers.map((marker) => ({
        id: marker.id,
        longitude: marker.longitude,
        latitude: marker.latitude,
        title: marker.title,
      })),
      markerActivate: (id) => {
        setSelectedPropertyId(id);
        setSelectedBuilding(null);
      },
      pinActivate: (id) => {
        const manager = managerRef.current;
        const pin = pinsRef.current.find((item) => item.id === id) ?? null;
        if (!manager || !pin) return;
        if (!manager.is3D) manager.set3DMode(true);
        manager.flyToCoordinate(pin.center, 17);
        if (manager.getBuilding(id)) manager.selectBuildingById(id);
      },
      onEvent: (event) => {
        switch (event.type) {
          case "ready":
            setReady(true);
            // A pre-ready "style-failed" that did not prevent the map from
            // loading was a transient fetch hiccup — drop the banner.
            setError((current) =>
              current?.code === "style-failed" ? null : current,
            );
            setBuildingsAvailable(
              managerRef.current?.buildingsAvailable ?? false,
            );
            // Restore user pins from storage/account into the fresh style.
            managerRef.current?.setPins(pinsRef.current);
            break;
          case "error":
            setError(event.error);
            break;
          case "buildingSelect":
            setSelectedBuilding(event.building);
            setSelectedPropertyId(null);
            break;
          case "buildingDeselect":
            setSelectedBuilding(null);
            break;
          case "pinsChanged": {
            const next = event.pins;
            // Mirror add/update/remove onto the account when signed in.
            if (syncEnabled) syncPinDiff(prevPinsRef.current, next);
            prevPinsRef.current = next;
            setPins(next);
            break;
          }
          default:
            break;
        }
      },
    });
    managerRef.current = manager;
    manager.init();

    return () => {
      manager.destroy();
      managerRef.current = null;
    };
    // Mount-scoped: props are server-provided constants for the page's
    // lifetime; retryKey forces a clean re-create after a style failure.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [webglSupported, retryKey]);

  // Upload guest-made pins once a signed-in session is live (one-shot).
  React.useEffect(() => {
    if (!ready || !syncEnabled) return;
    for (const pin of initialMerge.localOnly) {
      void savePinToServer(pin);
    }
  }, [ready, syncEnabled, initialMerge]);

  // Surface a hint when the basemap takes unusually long.
  React.useEffect(() => {
    if (ready || !webglSupported) return;
    const timer = window.setTimeout(() => setSlow(true), 12000);
    return () => window.clearTimeout(timer);
  }, [ready, webglSupported, retryKey]);

  // Fullscreen state follows the document (Esc handled by the browser).
  React.useEffect(() => {
    const onChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  // Optional debug handle: /map3d?debug=1 exposes the manager for
  // console inspection and end-to-end automation. Never enabled implicitly.
  React.useEffect(() => {
    if (typeof window === "undefined") return;
    if (!new URLSearchParams(window.location.search).has("debug")) return;
    const debugWindow = window as Window & { __map3d?: MapManager | null };
    debugWindow.__map3d = managerRef.current;
    return () => {
      delete debugWindow.__map3d;
    };
  }, [ready, retryKey]);

  /* -------------------------------- actions ----------------------------- */

  const handleToggle3D = () => {
    const next = !is3D;
    managerRef.current?.set3DMode(next);
    setIs3D(next);
  };

  const handleToggleBuildings = () => {
    const next = !buildingsVisible;
    managerRef.current?.setBuildingsVisible(next);
    setBuildingsVisible(next);
  };

  const handleToggleTerrain = async () => {
    const next = !terrainOn;
    const enabled = await managerRef.current?.setTerrain(next);
    if (enabled) setTerrainOn(next);
  };

  const handleLocate = () => {
    const manager = managerRef.current;
    if (!manager || typeof navigator === "undefined") return;
    navigator.geolocation?.getCurrentPosition(
      (position) => {
        manager.flyToCoordinate(
          [position.coords.longitude, position.coords.latitude],
          16,
        );
      },
      () => {
        /* permission denied / unavailable — non-fatal */
      },
    );
  };

  const handleToggleFullscreen = () => {
    const container = containerRef.current?.parentElement;
    if (!container) return;
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => undefined);
    } else {
      void container.requestFullscreen().catch(() => undefined);
    }
  };

  const handleProviderChange = (id: string) => {
    const changed = managerRef.current?.setStyle(id);
    setProviderId(id);
    if (changed) {
      setSelectedBuilding(null);
      setSelectedPropertyId(null);
      setReady(false);
    }
  };

  const handleQuickPlace = (place: Map3DQuickPlace) => {
    const manager = managerRef.current;
    if (!manager) return;
    if (!manager.is3D) {
      manager.set3DMode(true);
      setIs3D(true);
    }
    const selected = manager.selectBuildingById(place.id);
    if (selected) {
      manager.flyToBuilding(place.id);
    } else {
      manager.flyToCoordinate(place.center, 17);
    }
  };

  const handleResetAll = () => {
    setSelectedBuilding(null);
    setSelectedPropertyId(null);
    managerRef.current?.resetView();
  };

  const selectedIsPinned = selectedBuilding
    ? pins.some((pin) => pin.id === selectedBuilding.id)
    : false;

  const handleTogglePin = () => {
    const manager = managerRef.current;
    if (!manager || !selectedBuilding) return;
    if (selectedIsPinned) {
      manager.unpin(selectedBuilding.id);
    } else {
      manager.pinBuilding(selectedBuilding);
    }
  };

  const selectedPin = selectedBuilding
    ? (pins.find((pin) => pin.id === selectedBuilding.id) ?? null)
    : null;

  const handleSaveNote = (note: string) => {
    const manager = managerRef.current;
    if (!manager || !selectedPin) return;
    manager.updatePin({ ...selectedPin, note: note || null });
  };

  const handleShowProperty3D = () => {
    const manager = managerRef.current;
    if (!manager || !selectedProperty) return;
    const pin = manager.pinProperty({
      id: selectedProperty.id,
      longitude: selectedProperty.longitude,
      latitude: selectedProperty.latitude,
      title: selectedProperty.title,
    });
    if (!manager.is3D) {
      manager.set3DMode(true);
      setIs3D(true);
    }
    manager.flyToCoordinate(pin.center, 17.5);
  };

  const handlePinActivate = (pin: PinnedBuilding) => {
    const manager = managerRef.current;
    if (!manager) return;
    if (!manager.is3D) {
      manager.set3DMode(true);
      setIs3D(true);
    }
    manager.flyToCoordinate(pin.center, 17);
    if (manager.getBuilding(pin.id)) manager.selectBuildingById(pin.id);
  };

  /* ------------------------------- rendering ---------------------------- */

  if (!webglSupported) {
    return (
      <div
        className={cn(
          "flex items-center justify-center bg-primary-950 px-4",
          height,
        )}
      >
        <div className="max-w-md rounded-2xl border border-white/10 bg-white/5 p-8 text-center backdrop-blur">
          <AlertTriangle
            className="mx-auto size-10 text-amber-300"
            aria-hidden="true"
          />
          <h1 className="mt-4 font-display text-lg font-extrabold text-white">
            مرورگر شما از نقشه سه‌بعدی پشتیبانی نمی‌کند
          </h1>
          <p className="mt-2 text-sm leading-7 text-white/65">
            برای نمایش نقشه سه‌بعدی به WebGL نیاز است. می‌توانید از نقشه
            دوبعدی شهر استفاده کنید؛ سایر بخش‌های سایت کامل در دسترس هستند.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <Link
              href="/map"
              className="inline-flex h-10 items-center rounded-full bg-accent-600 px-5 text-sm font-bold text-white transition-colors hover:bg-accent-700"
            >
              نقشه دوبعدی شهر
            </Link>
            <Link
              href="/properties"
              className="inline-flex h-10 items-center rounded-full border border-white/20 px-5 text-sm font-bold text-white transition-colors hover:bg-white/10"
            >
              جست‌وجوی آگهی‌ها
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "relative w-full overflow-hidden bg-primary-950",
        height,
      )}
      dir="rtl"
      data-mode={is3D ? "3d" : "2d"}
      data-ready={ready ? "true" : "false"}
    >
      <h1 className="sr-only">نقشه سه‌بعدی تعاملی املاک</h1>

      {/* Map canvas host — plain full-size block; MapLibre's own CSS forces
          `position: relative` on its container, so absolute positioning here
          would be overridden and collapse the height. */}
      <div
        ref={containerRef}
        className="relative z-0 h-full w-full"
        role="application"
        aria-label="نقشه سه‌بعدی تعاملی — با کلیدهای جهت‌دار جابه‌جا شوید"
      />

      {/* Top bar */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex flex-wrap items-center gap-2 p-3 lg:p-4">
        <div className="glass-dark pointer-events-auto flex h-11 items-center gap-2 rounded-full px-4 text-sm font-bold">
          <Compass className="size-4 text-sky-300" aria-hidden="true" />
          {title ?? "نقشه سه‌بعدی"}
          <span className="text-[11px] font-normal text-white/60">
            {getMapProvider(providerId).name}
          </span>
          {headerLink ? (
            <a
              href={headerLink.href}
              className="rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-white/80 transition-colors hover:bg-white/20 hover:text-white"
            >
              {headerLink.label}
            </a>
          ) : null}
        </div>

        <div className="pointer-events-auto ms-auto flex items-center gap-2">
          <label className="glass-dark flex h-11 items-center gap-2 rounded-full px-4 text-[11px] text-white/75">
            <span className="sr-only">انتخاب سبک نقشه</span>
            <select
              value={providerId}
              onChange={(event) => handleProviderChange(event.target.value)}
              className="bg-transparent text-xs font-bold text-white outline-none [&>option]:bg-primary-950"
              aria-label="سبک نقشه"
            >
              {listMapProviders().map((provider) => (
                <option key={provider.id} value={provider.id}>
                  {provider.name}
                </option>
              ))}
            </select>
          </label>
          <div className="glass-dark hidden h-11 items-center gap-2 rounded-full px-4 text-[11px] text-white/70 sm:flex">
            {ready ? (
              <>
                <Mountain className="size-3.5 text-sky-300" aria-hidden="true" />
                ساختمان‌ها از تراز ۱۵ سه‌بعدی می‌شوند
              </>
            ) : (
              <>
                <Loader2
                  className="size-3.5 animate-spin text-sky-300"
                  aria-hidden="true"
                />
                در حال بارگذاری…
              </>
            )}
          </div>
        </div>
      </div>

      {/* Controls */}
      <div className="absolute inset-x-0 bottom-24 z-10 flex justify-center px-3 lg:inset-x-auto lg:bottom-auto lg:left-3 lg:top-24 lg:justify-start lg:px-0">
        <Map3DControls
          is3D={is3D}
          buildingsVisible={buildingsVisible}
          buildingsAvailable={buildingsAvailable}
          terrainAvailable={terrainAvailable}
          terrainActive={terrainOn}
          isFullscreen={isFullscreen}
          className="max-w-full overflow-x-auto no-scrollbar lg:overflow-visible"
          onZoomIn={() => managerRef.current?.zoomBy(1)}
          onZoomOut={() => managerRef.current?.zoomBy(-1)}
          onLocate={handleLocate}
          onResetBearing={() => managerRef.current?.resetBearing()}
          onResetView={handleResetAll}
          onToggle3D={handleToggle3D}
          onToggleBuildings={handleToggleBuildings}
          onToggleTerrain={() => void handleToggleTerrain()}
          onToggleFullscreen={handleToggleFullscreen}
        />
      </div>

      {/* Quick places (custom buildings) — hidden while a card/panel is open
          so the focused content owns the bottom edge. */}
      {quickPlaces.length > 0 ? (
        <div dir="ltr" className="absolute inset-x-0 bottom-8 z-10 flex items-center gap-2 overflow-x-auto px-3 no-scrollbar lg:bottom-4 lg:justify-center">
          <span className="glass-dark flex h-8 shrink-0 items-center rounded-full px-3 text-[10px] font-bold text-white/70">
            مکان‌های نمونه
          </span>
          {quickPlaces.map((place) => (
            <button
              key={place.id}
              type="button"
              onClick={() => handleQuickPlace(place)}
              className={cn(
                "glass-dark flex h-10 shrink-0 items-center gap-1.5 rounded-full px-3 text-[11px] font-bold text-white/90",
                "transition-colors hover:bg-sky-600/80",
              )}
              aria-label={`نمایش ساختمان ${place.name} روی نقشه`}
            >
              <MapPin className="size-3 text-teal-300" aria-hidden="true" />
              {place.name}
              {place.height ? (
                <span className="text-[9px] font-normal text-white/70">
                  {place.height.toLocaleString("fa-IR")} متر
                </span>
              ) : null}
            </button>
          ))}
        </div>
      ) : null}

      {/* Pinned properties tray ("املاک نشان‌شده") */}
      {pins.length > 0 ? (
        <div dir="ltr" className="absolute inset-x-0 bottom-16 z-10 flex items-center gap-2 overflow-x-auto px-3 no-scrollbar lg:bottom-14 lg:justify-center">
          <span className="glass-dark flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3 text-[10px] font-bold text-amber-200">
            <BookmarkCheck className="size-3.5" aria-hidden="true" />
            املاک نشان‌شده ({toPersianDigits(pins.length)})
          </span>
          {pins.map((pin) => (
            <span
              key={pin.id}
              className="glass-dark flex h-10 shrink-0 items-center rounded-full pe-1 ps-3 text-[11px] font-bold text-white/90"
            >
              <button
                type="button"
                onClick={() => handlePinActivate(pin)}
                className="flex items-center gap-1.5"
                aria-label={`نمایش ملک نشان‌شده ${pin.name} روی نقشه`}
                title={pin.note ?? undefined}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "size-2 rounded-sm",
                    pin.kind === "property" ? "bg-sky-400" : "bg-amber-400",
                  )}
                />
                {pin.name}
                {pin.note ? (
                  <StickyNote
                    className="size-3 text-white/70"
                    aria-hidden="true"
                  />
                ) : null}
              </button>
              <button
                type="button"
                onClick={() => managerRef.current?.unpin(pin.id)}
                aria-label={`حذف نشان ${pin.name}`}
                className="ms-1 flex size-8 items-center justify-center rounded-full text-white/60 transition-colors hover:bg-white/15 hover:text-white"
              >
                <X className="size-3" aria-hidden="true" />
              </button>
            </span>
          ))}
        </div>
      ) : null}

      {/* Loading overlay */}
      {!ready && !error ? (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-primary-950/70 backdrop-blur-sm">
          <div className="text-center">
            <Loader2
              className="mx-auto size-8 animate-spin text-sky-300"
              aria-hidden="true"
            />
            <p className="mt-3 text-sm font-bold text-white">
              در حال بارگذاری نقشه سه‌بعدی…
            </p>
            {slow ? (
              <p className="mt-2 max-w-xs text-xs leading-6 text-white/60">
                بارگذاری کمی طول کشیده است. اتصال شبکه را بررسی کنید؛ در صورت
                ناموفق بودن، پیام خطا نمایش داده می‌شود.
              </p>
            ) : null}
          </div>
        </div>
      ) : null}

      {/* Error banner (non-fatal when already ready) */}
      {error ? (
        <div className="pointer-events-none absolute inset-x-0 top-20 z-20 flex justify-center px-4">
          <div
            className="glass-dark pointer-events-auto flex max-w-lg items-start gap-3 rounded-2xl border-amber-400/30 p-3"
            role="alert"
          >
            <AlertTriangle
              className="mt-0.5 size-4 shrink-0 text-amber-300"
              aria-hidden="true"
            />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-white">{error.message}</p>
              {!ready ? (
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setReady(false);
                    setSlow(false);
                    setRetryKey((key) => key + 1);
                  }}
                  className="mt-2 inline-flex h-10 items-center rounded-full bg-accent-600 px-4 text-[11px] font-bold text-white transition-colors hover:bg-accent-700"
                >
                  تلاش دوباره
                </button>
              ) : null}
            </div>
            <button
              type="button"
              onClick={() => setError(null)}
              aria-label="بستن پیام خطا"
              className="flex size-8 items-center justify-center rounded-full bg-white/10 text-white/80 transition-colors hover:bg-white/20 hover:text-white"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      ) : null}

      {/* Selection panels */}
      {selectedBuilding ? (
        <BuildingPanel
          key={selectedBuilding.id}
          info={selectedBuilding}
          isPinned={selectedIsPinned}
          note={selectedPin?.note ?? null}
          syncEnabled={syncEnabled}
          onSaveNote={handleSaveNote}
          onTogglePin={handleTogglePin}
          onClose={() => {
            setSelectedBuilding(null);
            managerRef.current?.clearSelection();
          }}
          onFly={() => {
            managerRef.current?.flyToBuilding(selectedBuilding.id);
          }}
        />
      ) : null}

      {selectedProperty ? (
        <PropertyMiniCard
          title={selectedProperty.title}
          price={selectedProperty.price}
          slug={selectedProperty.slug}
          onShow3D={handleShowProperty3D}
          onClose={() => setSelectedPropertyId(null)}
        />
      ) : null}
    </div>
  );
}
