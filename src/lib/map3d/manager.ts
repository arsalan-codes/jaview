import { AttributionControl, Map as MapLibreMap } from "maplibre-gl";

import { CameraController } from "./camera";
import { detectWebGLSupport } from "./capabilities";
import {
  BUILDINGS_LAYER_ID,
  CUSTOM_BUILDINGS_LAYER_ID,
  CUSTOM_BUILDINGS_OUTLINE_ID,
  MAX_PINS,
} from "./constants";
import {
  add3DBuildings,
  setBuildingsVisible,
  type BuildingSourceInfo,
} from "./buildings";
import {
  addCustomBuildings,
  setCustomBuildingsData,
  setCustomBuildingsVisible,
} from "./custom-buildings";
import { applyPropertyFootprint } from "./footprint";
import { HighlightController } from "./highlight";
import {
  buildingInfoFromGeoJSONFeature,
  MapInteractionManager,
} from "./interaction";
import { MarkerLayer } from "./markers";
import { Model3DLayer } from "./models";
import {
  PinnedLayer,
  pinFromBuildingInfo,
  pinFromProperty,
  removePin,
  upsertPin,
} from "./pins";
import { getMapProvider, type MapProvider } from "./provider";
import { TerrainController } from "./terrain";
import { ensureWorkerUrl } from "./worker";
import {
  DEFAULT_HEIGHT_CONFIG,
  type Bounds,
  type BuildingInfo,
  type HeightConfig,
  type LngLat,
  type Map3DError,
  type Map3DEventListener,
  type Map3DMarker,
  type Model3DConfig,
  type PinnedBuilding,
} from "./types";

/**
 * MapManager — the single entry point of the Map3D engine.
 *
 * Owns the MapLibre instance and wires provider → layers → interaction →
 * camera. The UI layer talks to this class only through its imperative
 * API and receives typed events; no business logic lives here.
 */

export type MapManagerOptions = {
  container: HTMLElement;
  /** Provider registry id; defaults to OpenFreeMap Liberty. */
  providerId?: string;
  /** Self-hosted MapLibre worker URL (defaults to /maplibre/…-worker.mjs). */
  workerUrl?: string;
  center: LngLat;
  zoom?: number;
  heightConfig?: HeightConfig;
  customBuildings?: unknown;
  markers?: Map3DMarker[];
  models?: Model3DConfig[];
  allowedModelHosts?: string[];
  /** Called when a property marker is activated (app data layer). */
  markerActivate?: (id: string) => void;
  /** Called when a pinned-property marker is activated. */
  pinActivate?: (id: string) => void;
  onEvent: Map3DEventListener;
};

const DEFAULT_ZOOM = 16;

/**
 * The basemap style is fetched from an external tile host; a
 * transient "Failed to fetch" is common on flaky networks. The
 * manager silently re-applies the style this many times (with
 * these delays) before reporting a fatal style failure.
 */
const MAX_STYLE_RETRIES = 2;
const STYLE_RETRY_DELAYS = [1_000, 3_000];

export class MapManager {
  static isSupported(): boolean {
    return detectWebGLSupport();
  }

  private mapRef: MapLibreMap | null = null;
  private provider: MapProvider;
  private attributionControl: AttributionControl | null = null;
  private fallbackAttempted = false;
  private heightConfig: HeightConfig;
  private cameraController: CameraController | null = null;
  private interactionManager: MapInteractionManager | null = null;
  private highlightController: HighlightController | null = null;
  private markerLayer: MarkerLayer | null = null;
  private modelLayer: Model3DLayer | null = null;
  /** Last applied models — re-applied after a style switch. */
  private currentModels: Model3DConfig[] = [];
  /** Last applied listing footprint — re-applied after a style switch. */
  private propertyFootprint: LngLat[] | null = null;
  private pinLayer: PinnedLayer | null = null;
  private storedPins: PinnedBuilding[] = [];
  private terrainController: TerrainController | null = null;
  private buildingSource: BuildingSourceInfo | null = null;
  private registry = new Map<string, BuildingInfo>();
  private ready = false;
  private destroyed = false;
  private styleFailed = false;
  private styleEverLoaded = false;
  /** A provider switch is in flight (waiting for its `style.load`). */
  private styleSwitching = false;
  private styleRetryCount = 0;
  private styleRetryTimer: ReturnType<typeof setTimeout> | null = null;
  private mode3d = false;
  private buildingsEnabled = true;

  constructor(private readonly options: MapManagerOptions) {
    this.provider = getMapProvider(options.providerId);
    this.heightConfig = options.heightConfig ?? DEFAULT_HEIGHT_CONFIG;
  }

  get map(): MapLibreMap | null {
    return this.mapRef;
  }

  get isReady(): boolean {
    return this.ready;
  }

  get is3D(): boolean {
    return this.mode3d;
  }

  get buildingsAvailable(): boolean {
    return this.buildingSource != null;
  }

  get providerInfo(): MapProvider {
    return this.provider;
  }

  /* ------------------------------- lifecycle ---------------------------- */

  init(): void {
    if (this.mapRef || this.destroyed) return;
    ensureWorkerUrl(this.options.workerUrl);
    const map = new MapLibreMap({
      container: this.options.container,
      style: this.provider.styleUrl,
      center: this.options.center,
      zoom: this.options.zoom ?? DEFAULT_ZOOM,
      bearing: 0,
      pitch: 0,
      canvasContextAttributes: { antialias: true },
      attributionControl: false,
    });
    this.attributionControl = new AttributionControl({
      compact: true,
      customAttribution: this.provider.attribution,
    });
    map.addControl(this.attributionControl, "top-left");
    this.mapRef = map;
    this.cameraController = new CameraController(map, {
      center: this.options.center,
      zoom: this.options.zoom ?? DEFAULT_ZOOM,
      pitch: 0,
      bearing: 0,
    });

    map.on("style.load", this.handleStyleLoad);
    map.on("error", this.handleMapError);
  }

  destroy(): void {
    this.destroyed = true;
    if (this.styleRetryTimer !== null) {
      clearTimeout(this.styleRetryTimer);
      this.styleRetryTimer = null;
    }
    this.interactionManager?.detach();
    this.modelLayer?.destroy();
    this.markerLayer?.destroy();
    this.pinLayer?.destroy();
    this.terrainController?.disable();
    this.mapRef?.remove();
    this.mapRef = null;
    this.ready = false;
  }

  /* ------------------------------ style wiring -------------------------- */

  private handleStyleLoad = (): void => {
    const map = this.mapRef;
    if (!map || this.destroyed) return;
    this.styleEverLoaded = true;
    this.styleSwitching = false;
    this.styleRetryCount = 0;
    if (this.styleRetryTimer !== null) {
      clearTimeout(this.styleRetryTimer);
      this.styleRetryTimer = null;
    }

    // 1. OSM buildings — detected from the loaded style, never hard-coded.
    this.buildingSource = add3DBuildings(
      map,
      map.getStyle(),
      this.heightConfig,
    );

    // 2. Highlight + custom layers.
    this.highlightController = new HighlightController(map);
    this.highlightController.ensureLayers();

    const custom = addCustomBuildings(
      map,
      this.options.customBuildings,
      this.heightConfig,
    );
    if (custom.error) this.emitError(custom.error);
    // Pre-register custom buildings so camera/select APIs work before the
    // first hover (custom data is app-owned, unlike OSM features).
    for (const feature of custom.features) {
      const info = buildingInfoFromGeoJSONFeature(feature, this.heightConfig);
      if (info) this.registry.set(info.id, info);
    }

    // 2b. Listing footprint (when the property page supplied one).
    applyPropertyFootprint(map, this.propertyFootprint);

    // 3. Markers (application data).
    this.markerLayer = new MarkerLayer(map, this.onMarkerActivate);
    if (this.options.markers?.length) this.markerLayer.add(this.options.markers);

    // 4. User pins ("نشان‌کردن به عنوان ملک") — persistent 3D volumes.
    this.pinLayer?.destroy();
    this.pinLayer = new PinnedLayer(map, {
      onSelect: (id) => this.options.pinActivate?.(id),
    });
    this.pinLayer.ensureLayers();
    if (this.storedPins.length > 0) this.pinLayer.setPins(this.storedPins);

    // 4. Interaction.
    this.interactionManager?.detach();
    this.interactionManager = new MapInteractionManager(map, {
      queryLayers: () => this.interactiveLayerIds(),
      highlight: this.highlightController,
      emit: this.options.onEvent,
      heightConfig: this.heightConfig,
      remember: (info) => this.registry.set(info.id, info),
    });
    this.interactionManager.attach();

    // 5. Terrain + optional models.
    this.terrainController = new TerrainController(map, this.provider);
    this.modelLayer?.destroy();
    this.modelLayer = new Model3DLayer({
      map,
      allowedHosts: this.options.allowedModelHosts,
      onError: (error) => this.emitError(error),
      onLoadStart: (id) => this.options.onEvent({ type: "model-loading", id }),
      onLoad: (id) => this.options.onEvent({ type: "model-loaded", id }),
    });
    // A style swap wipes custom layers — re-apply the last models so a
    // model survives a street/satellite switch without duplication.
    if (this.currentModels.length) void this.setModels(this.currentModels);

    // Apply current mode after every (re)load.
    this.applyVisibility();
    if (this.mode3d) this.cameraController?.set3DMode(true);

    if (!this.ready) {
      this.ready = true;
      this.options.onEvent({ type: "ready" });
    }
  };

  private handleMapError = (event: { error?: unknown }): void => {
    if (this.styleFailed) return;
    const error = event.error as { message?: string; status?: number } | null;
    const message = error?.message ?? "خطای نامشخص نقشه";
    // A style failure shows up before any style was ever loaded AND while
    // the style still has no layers — or while a provider switch is still
    // in flight (the *old* style is still on the map then, so
    // `styleHasLayers` stays true; `styleSwitching` tracks that case so
    // a failed switch retries instead of leaving the map stuck).
    const styleHasLayers = (this.mapRef?.getStyle()?.layers?.length ?? 0) > 0;
    const awaitingStyle =
      this.styleSwitching || (!this.styleEverLoaded && !styleHasLayers);
    if (!this.ready && awaitingStyle) {
      // Transient network hiccups ("Failed to fetch (0)") are common
      // against the tile host — retry the style a couple of times
      // with backoff before giving up and surfacing the banner.
      if (this.styleRetryCount < MAX_STYLE_RETRIES) {
        const attempt = this.styleRetryCount;
        this.styleRetryCount += 1;
        this.styleRetryTimer = setTimeout(() => {
          this.styleRetryTimer = null;
          if (this.destroyed) return;
          if (this.styleSwitching || !this.styleEverLoaded) {
            this.styleFailed = false;
            this.mapRef?.setStyle(this.provider.styleUrl);
          }
        }, STYLE_RETRY_DELAYS[attempt] ?? STYLE_RETRY_DELAYS[STYLE_RETRY_DELAYS.length - 1]);
        return;
      }
      if (!this.fallbackAttempted && this.provider.fallback) {
        this.fallbackAttempted = true;
        this.styleRetryCount = 0;
        this.provider = {
          ...this.provider,
          styleUrl: this.provider.fallback.styleUrl,
          attribution: this.provider.fallback.attribution,
        };
        this.replaceAttribution(this.provider.attribution);
        this.styleSwitching = true;
        try {
          this.mapRef?.setStyle(this.provider.styleUrl);
          return;
        } catch {
          // Surface the original style failure below when setStyle itself fails.
        }
      }

      this.styleFailed = true;
      this.emitError({
        code: "style-failed",
        message: `بارگذاری نقشه اصلی و نسخه پشتیبان ناموفق بود: ${message}`,
        cause: event.error,
      });
      return;
    }
    // Non-fatal after that point — log only.
    if (error?.status) {
      console.warn("[map3d] non-fatal map error:", message);
    }
  };

  private replaceAttribution(attribution: string): void {
    const map = this.mapRef;
    if (!map) return;
    if (this.attributionControl) map.removeControl(this.attributionControl);
    this.attributionControl = new AttributionControl({
      compact: true,
      customAttribution: attribution,
    });
    map.addControl(this.attributionControl, "top-left");
  }

  private emitError(error: Map3DError): void {
    this.options.onEvent({ type: "error", error });
  }

  private interactiveLayerIds(): string[] {
    return [
      BUILDINGS_LAYER_ID,
      CUSTOM_BUILDINGS_LAYER_ID,
      CUSTOM_BUILDINGS_OUTLINE_ID,
    ];
  }

  /* ------------------------------ public API ---------------------------- */

  /** Animated 2D ⇄ 3D switch (camera + progressive buildings). */
  set3DMode(enabled: boolean): void {
    this.mode3d = enabled;
    this.cameraController?.set3DMode(enabled);
    this.applyVisibility();
  }

  /**
   * Hot-swap the map style/provider. Layers, interaction and markers are
   * re-attached automatically on the next `style.load`.
   */
  setStyle(providerId: string): boolean {
    const provider = getMapProvider(providerId);
    const map = this.mapRef;
    if (!map || provider.id === this.provider.id) return false;
    this.provider = provider;
    this.fallbackAttempted = false;
    this.replaceAttribution(provider.attribution);
    this.styleFailed = false;
    // Track the switch so a failed load is retried/surfaced instead of
    // stranding the map on the old style with `ready` stuck at false.
    // The retry counter is *not* reset here — it only resets on a
    // successful style.load, which keeps the retry budget finite.
    this.styleSwitching = true;
    if (this.styleRetryTimer !== null) {
      clearTimeout(this.styleRetryTimer);
      this.styleRetryTimer = null;
    }
    // Force the next style.load to run the full wiring and re-emit `ready`.
    this.ready = false;
    map.setStyle(provider.styleUrl);
    return true;
  }

  setBuildingsVisible(visible: boolean): void {
    this.buildingsEnabled = visible;
    this.applyVisibility();
  }

  private applyVisibility(): void {
    const map = this.mapRef;
    if (!map) return;
    const effective = this.mode3d && this.buildingsEnabled;
    if (map.getLayer(BUILDINGS_LAYER_ID)) setBuildingsVisible(map, effective);
    if (map.getLayer(CUSTOM_BUILDINGS_LAYER_ID)) {
      setCustomBuildingsVisible(map, effective);
    }
  }

  /** Live-update custom buildings without touching the style. */
  setCustomBuildings(data: unknown): void {
    const map = this.mapRef;
    if (!map) return;
    const result = setCustomBuildingsData(map, data, this.heightConfig);
    if (result.error) this.emitError(result.error);
  }

  /**
   * Highlight the listing's hand-drawn footprint. The ring is kept and
   * re-applied after every style switch; `null` clears the highlight.
   */
  setPropertyFootprint(ring: readonly LngLat[] | null): void {
    this.propertyFootprint = ring
      ? ring.map(([lng, lat]) => [lng, lat] as LngLat)
      : null;
    const map = this.mapRef;
    if (!map) return;
    applyPropertyFootprint(map, this.propertyFootprint);
  }

  /* -------------------------------- user pins --------------------------- */

  /** Restore pins from application storage (no event is emitted). */
  setPins(pins: PinnedBuilding[]): void {
    this.storedPins = pins.slice(0, MAX_PINS);
    this.pinLayer?.setPins(this.storedPins);
  }

  getPins(): PinnedBuilding[] {
    return [...this.storedPins];
  }

  isPinned(id: string): boolean {
    return this.storedPins.some((pin) => pin.id === id);
  }

  /** Mark a selected building (OSM/custom) as a property pin. */
  pinBuilding(info: BuildingInfo): PinnedBuilding {
    const pin = pinFromBuildingInfo(info);
    this.storedPins = upsertPin(this.storedPins, pin);
    this.pinLayer?.add(pin);
    this.emitPins();
    return pin;
  }

  /** Mark an existing listing as a property pin (synthesised volume). */
  pinProperty(input: {
    id: string;
    longitude: number;
    latitude: number;
    title: string;
    height?: number;
  }): PinnedBuilding {
    const pin = pinFromProperty(input);
    this.storedPins = upsertPin(this.storedPins, pin);
    this.pinLayer?.add(pin);
    this.emitPins();
    return pin;
  }

  unpin(id: string): void {
    if (!this.storedPins.some((pin) => pin.id === id)) return;
    this.storedPins = removePin(this.storedPins, id);
    this.pinLayer?.remove(id);
    this.emitPins();
  }

  /** Upsert an existing pin (e.g. an edited note) and re-emit. */
  updatePin(pin: PinnedBuilding): void {
    this.storedPins = upsertPin(this.storedPins, pin);
    this.pinLayer?.add(pin);
    this.emitPins();
  }

  private emitPins(): void {
    this.options.onEvent({ type: "pinsChanged", pins: [...this.storedPins] });
  }

  /** Known buildings (custom upfront + everything interacted with). */
  getBuilding(id: string): BuildingInfo | null {
    return this.registry.get(id) ?? null;
  }

  /** Register building data the app already owns (e.g. custom GeoJSON). */
  rememberBuilding(info: BuildingInfo): void {
    this.registry.set(info.id, info);
  }

  selectBuilding(info: BuildingInfo): void {
    this.interactionManager?.select(info);
  }

  selectBuildingById(id: string): boolean {
    const info = this.registry.get(id);
    if (!info) return false;
    this.interactionManager?.select(info);
    return true;
  }

  clearSelection(): void {
    this.interactionManager?.clearSelection();
  }

  flyToBuilding(id: string): boolean {
    const info = this.registry.get(id);
    if (!info || !this.cameraController) return false;
    this.cameraController.flyToBuilding(info);
    return true;
  }

  /**
   * Fly to a point, optionally restaging the camera. The property page
   * uses this to frame its listing at a street-level 3D angle, and its
   * «بازگشت به ملک» control to return there after a visitor has
   * panned away.
   */
  flyToCoordinate(
    lngLat: LngLat,
    zoom?: number,
    options?: { pitch?: number; bearing?: number },
  ): void {
    this.cameraController?.flyToCoordinate(lngLat, {
      zoom,
      pitch: options?.pitch,
      bearing: options?.bearing,
    });
  }

  focusBounds(
    bounds: Bounds,
    options?: {
      padding?: number;
      pitch?: number;
      bearing?: number;
      maxZoom?: number;
    },
  ): void {
    this.cameraController?.fitBounds(bounds, options);
  }

  resetView(): void {
    this.cameraController?.resetView();
  }

  zoomBy(delta: number): void {
    this.cameraController?.zoomBy(delta);
  }

  resetBearing(): void {
    this.cameraController?.resetBearing();
  }

  async setTerrain(enabled: boolean): Promise<boolean> {
    if (!this.terrainController) return false;
    if (enabled) return this.terrainController.enable();
    this.terrainController.disable();
    return true;
  }

  async setModels(models: Model3DConfig[]): Promise<void> {
    this.currentModels = models;
    if (!this.modelLayer) return;
    this.modelLayer.clear();
    for (const model of models) {
      await this.modelLayer.addModel(model);
    }
  }

  /**
   * Update one model's transform in place, loading it first when it is
   * not on the map yet. The placement editor drives this on every
   * control change, so a slider move repaints instantly instead of
   * re-downloading and re-parsing the GLB.
   */
  async setModelPlacement(config: Model3DConfig): Promise<void> {
    if (!this.modelLayer) return;
    this.currentModels = [config];
    if (this.modelLayer.updatePlacement(config)) return;
    this.modelLayer.clear();
    await this.modelLayer.addModel(config);
  }

  private onMarkerActivate = (id: string): void => {
    this.options.markerActivate?.(id);
  };
}
