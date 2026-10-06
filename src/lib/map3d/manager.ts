import { AttributionControl, Map as MapLibreMap } from "maplibre-gl";

import { CameraController } from "./camera";
import { detectWebGLSupport } from "./capabilities";
import {
  BUILDINGS_LAYER_ID,
  CUSTOM_BUILDINGS_LAYER_ID,
  CUSTOM_BUILDINGS_OUTLINE_ID,
} from "./constants";
import {
  add3DBuildings,
  remove3DBuildings,
  setBuildingsVisible,
  type BuildingSourceInfo,
} from "./buildings";
import {
  addCustomBuildings,
  setCustomBuildingsData,
  setCustomBuildingsVisible,
} from "./custom-buildings";
import { HighlightController } from "./highlight";
import { MapInteractionManager } from "./interaction";
import { MarkerLayer } from "./markers";
import { Model3DLayer } from "./models";
import { getMapProvider, type MapProvider } from "./provider";
import { TerrainController } from "./terrain";
import {
  DEFAULT_HEIGHT_CONFIG,
  type Bounds,
  type BuildingInfo,
  type CameraDefaults,
  type HeightConfig,
  type LngLat,
  type Map3DError,
  type Map3DEventListener,
  type Map3DMarker,
  type Model3DConfig,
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
  center: LngLat;
  zoom?: number;
  heightConfig?: HeightConfig;
  customBuildings?: unknown;
  markers?: Map3DMarker[];
  models?: Model3DConfig[];
  allowedModelHosts?: string[];
  /** Called when a property marker is activated (app data layer). */
  markerActivate?: (id: string) => void;
  onEvent: Map3DEventListener;
};

const DEFAULT_ZOOM = 16;

export class MapManager {
  static isSupported(): boolean {
    return detectWebGLSupport();
  }

  private mapRef: MapLibreMap | null = null;
  private provider: MapProvider;
  private heightConfig: HeightConfig;
  private cameraController: CameraController | null = null;
  private interactionManager: MapInteractionManager | null = null;
  private highlightController: HighlightController | null = null;
  private markerLayer: MarkerLayer | null = null;
  private modelLayer: Model3DLayer | null = null;
  private terrainController: TerrainController | null = null;
  private buildingSource: BuildingSourceInfo | null = null;
  private registry = new Map<string, BuildingInfo>();
  private ready = false;
  private destroyed = false;
  private styleFailed = false;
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
    map.addControl(
      new AttributionControl({ compact: true }),
      "bottom-right",
    );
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
    this.interactionManager?.detach();
    this.modelLayer?.destroy();
    this.markerLayer?.destroy();
    this.terrainController?.disable();
    this.mapRef?.remove();
    this.mapRef = null;
    this.ready = false;
  }

  /* ------------------------------ style wiring -------------------------- */

  private handleStyleLoad = (): void => {
    const map = this.mapRef;
    if (!map || this.destroyed) return;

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

    // 3. Markers (application data).
    this.markerLayer = new MarkerLayer(map, this.onMarkerActivate);
    if (this.options.markers?.length) this.markerLayer.add(this.options.markers);

    // 4. Interaction.
    this.interactionManager?.detach();
    this.interactionManager = new MapInteractionManager(map, {
      queryLayers: () => this.interactiveLayerIds(),
      highlight: this.highlightController,
      emit: (name, payload) => this.options.onEvent(name, payload),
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
    });

    // Apply current mode after every (re)load.
    this.applyVisibility();
    if (this.mode3d) this.cameraController?.set3DMode(true);

    if (!this.ready) {
      this.ready = true;
      this.options.onEvent("ready", undefined);
    }
  };

  private handleMapError = (event: { error?: unknown }): void => {
    const error = event.error as { message?: string; status?: number } | null;
    const message = error?.message ?? "خطای نامشخص نقشه";
    // Style failures before the first successful load are fatal for the map.
    if (!this.ready && !this.styleFailed) {
      this.styleFailed = true;
      this.emitError({
        code: "style-failed",
        message: `بارگذاری استایل نقشه ناموفق بود: ${message}`,
        cause: event.error,
      });
    }
    // Tile/source hiccups after load are non-fatal — log only.
    if (this.ready && error?.status) {
      console.warn("[map3d] non-fatal map error:", message);
    }
  };

  private emitError(error: Map3DError): void {
    this.options.onEvent("error", error);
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

  flyToCoordinate(lngLat: LngLat, zoom?: number): void {
    this.cameraController?.flyToCoordinate(lngLat, { zoom });
  }

  focusBounds(bounds: Bounds): void {
    this.cameraController?.fitBounds(bounds);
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
    if (!this.modelLayer) return;
    this.modelLayer.clear();
    for (const model of models) {
      await this.modelLayer.addModel(model);
    }
  }

  private onMarkerActivate = (id: string): void => {
    this.options.markerActivate?.(id);
  };
}
