import type {
  CustomLayerInterface,
  CustomRenderMethodInput,
  Map as MapLibreMap,
} from "maplibre-gl";
import { MercatorCoordinate } from "maplibre-gl";

import { isAllowedModelUrl } from "./capabilities";
import { computePlacementMatrix } from "./placement";
import type { Map3DError, Model3DConfig } from "./types";

/**
 * Optional GLB/GLTF layer (spec §9).
 *
 * three.js is *dynamically imported on first use* — applications that
 * never place a model never pay for it. Models render through a MapLibre
 * custom layer sharing the map's WebGL2 context (no second canvas, no
 * independent camera: the map's `mainMatrix` is the projection).
 *
 * Placement math: when `config.placement` is present it is rendered
 * through `computePlacementMatrix`, the single source of truth also
 * exercised by the editor and the public property page. Otherwise the
 * legacy `altitude`/`rotation`/`scale` fields are used.
 *
 * The loaded scene is wrapped in a `THREE.Group` so the file's own
 * node transforms are preserved — only the wrapper carries the
 * placement matrix.
 *
 * Security: `isAllowedModelUrl` (capabilities.ts) gates every fetch.
 */

const MODEL_LAYER_ID = "app-map3d-models";

/** Draco decoder files served from `public/draco/gltf/`. */
const DRACO_DECODER_PATH = "/draco/gltf/";

type ThreeModule = typeof import("three");

type ModelEntry = {
  config: Model3DConfig;
  /** Wrapper group carrying the placement matrix. */
  object: import("three").Object3D;
};

export class Model3DLayer {
  private three: ThreeModule | null = null;
  private scene: import("three").Scene | null = null;
  private camera: import("three").Camera | null = null;
  private renderer: import("three").WebGLRenderer | null = null;
  private models = new Map<string, ModelEntry>();
  private dracoLoader: import("three/examples/jsm/loaders/DRACOLoader.js").DRACOLoader | null =
    null;
  private initialized = false;
  private destroyed = false;

  constructor(
    private readonly options: {
      map: MapLibreMap;
      allowedHosts?: string[];
      onError?: (error: Map3DError) => void;
      /** A fetch is starting / finished — bookends around `onError`. */
      onLoadStart?: (id: string) => void;
      onLoad?: (id: string) => void;
    },
  ) {}

  get isInitialized(): boolean {
    return this.initialized;
  }

  /** Load three.js and register the custom layer (never throws). */
  async initialize(): Promise<boolean> {
    if (this.initialized) return true;
    if (this.destroyed) return false;
    try {
      const THREE = await import("three");
      if (this.destroyed) return false;

      this.three = THREE;
      this.scene = new THREE.Scene();
      this.camera = new THREE.Camera();

      const layer: CustomLayerInterface = {
        id: MODEL_LAYER_ID,
        type: "custom",
        renderingMode: "3d",
        onAdd: (map, gl) => {
          if (this.renderer || !this.three) return;
          const renderer = new this.three.WebGLRenderer({
            canvas: map.getCanvas(),
            context: gl,
            antialias: true,
          });
          renderer.autoClear = false;
          this.renderer = renderer;
        },
        render: (_gl, input: CustomRenderMethodInput) => {
          const three = this.three;
          const scene = this.scene;
          const camera = this.camera;
          const rendererInstance = this.renderer;
          if (!three || !scene || !camera || !rendererInstance) return;
          camera.projectionMatrix.fromArray(
            input.defaultProjectionData.mainMatrix,
          );
          rendererInstance.resetState();
          rendererInstance.render(scene, camera);
        },
      };

      if (this.options.map.getLayer(MODEL_LAYER_ID)) {
        this.options.map.removeLayer(MODEL_LAYER_ID);
      }
      this.options.map.addLayer(layer);
      this.initialized = true;
      return true;
    } catch (cause) {
      this.options.onError?.({
        code: "model-failed",
        message: "راه‌اندازی لایه مدل سه‌بعدی ناموفق بود.",
        cause,
      });
      return false;
    }
  }

  /**
   * A GLTFLoader wired with the Draco and Meshopt decoders.
   * The Draco loader (and its worker pool) is created once and
   * reused; it is disposed with the layer.
   */
  private async createLoader() {
    const [{ GLTFLoader }, { DRACOLoader }, { MeshoptDecoder }] =
      await Promise.all([
        import("three/examples/jsm/loaders/GLTFLoader.js"),
        import("three/examples/jsm/loaders/DRACOLoader.js"),
        import("three/examples/jsm/libs/meshopt_decoder.module.js"),
      ]);

    if (!this.dracoLoader) {
      const draco = new DRACOLoader();
      draco.setDecoderPath(DRACO_DECODER_PATH);
      this.dracoLoader = draco;
    }

    const loader = new GLTFLoader();
    loader.setDRACOLoader(this.dracoLoader);
    loader.setMeshoptDecoder(MeshoptDecoder);
    return loader;
  }

  /** Add (or replace) one model. Loads lazily; failures are non-fatal. */
  async addModel(config: Model3DConfig): Promise<void> {
    if (!(await this.initialize())) return;
    const three = this.three;
    const scene = this.scene;
    if (!three || !scene || this.destroyed) return;

    if (!isAllowedModelUrl(config.modelUrl, this.options.allowedHosts)) {
      this.options.onError?.({
        code: "model-failed",
        message: `آدرس مدل مجاز نیست: ${config.modelUrl}`,
      });
      return;
    }

    this.removeModel(config.id);

    // Announce the fetch before it happens — this is the only honest
    // moment for a host to show «در حال بارگذاری». The matrix-only
    // path (updatePlacement) never gets here, so a visibility toggle
    // cannot resurrect the note.
    this.options.onLoadStart?.(config.id);

    try {
      const loader = await this.createLoader();
      const gltf = await loader.loadAsync(config.modelUrl);
      if (this.destroyed || !this.scene) {
        disposeObject(gltf.scene);
        return;
      }

      const matrix = this.buildMatrix(three, config);

      // Wrapper group: keeps the file's own transforms intact while
      // the placement matrix sits on the wrapper alone.
      const wrapper = new three.Group();
      wrapper.matrixAutoUpdate = false;
      wrapper.matrix.copy(matrix);
      wrapper.add(gltf.scene);
      wrapper.visible = config.visible !== false;

      this.scene.add(wrapper);
      this.models.set(config.id, { config, object: wrapper });
      this.options.map.triggerRepaint();
      this.options.onLoad?.(config.id);
    } catch (cause) {
      this.options.onError?.({
        code: "model-failed",
        message: `بارگذاری مدل ناموفق بود: ${config.id}`,
        cause,
      });
    }
  }

  /**
   * Recompute the transform of an already-loaded model without
   * re-fetching the file — the placement editor calls this on every
   * control change, so dragging a slider never reloads the GLB.
   *
   * Returns false when the id is unknown or the file itself changed,
   * in which case the caller must addModel() instead.
   */
  updatePlacement(config: Model3DConfig): boolean {
    const entry = this.models.get(config.id);
    const three = this.three;
    if (!entry || !three) return false;
    // A different file needs a real reload, not a matrix swap.
    if (entry.config.modelUrl !== config.modelUrl) return false;

    entry.config = config;
    entry.object.matrix.copy(this.buildMatrix(three, config));
    entry.object.visible = config.visible !== false;
    this.options.map.triggerRepaint();
    return true;
  }

  /** Placement (preferred) or legacy transform, as a three.Matrix4. */
  private buildMatrix(
    three: ThreeModule,
    config: Model3DConfig,
  ): import("three").Matrix4 {
    const mercator = MercatorCoordinate.fromLngLat(
      [config.longitude, config.latitude],
      0,
    );
    const metersToMercator = mercator.meterInMercatorCoordinateUnits();
    const mercatorAnchor = {
      x: mercator.x,
      y: mercator.y,
      z: mercator.z,
    };

    if (config.placement) {
      const elements = computePlacementMatrix({
        placement: config.placement,
        mercator: mercatorAnchor,
        metersToMercator,
        boundingBox: config.boundingBox ?? null,
      });
      return new three.Matrix4().fromArray(elements);
    }

    // Legacy path (no placement contract): altitude + rotation + scale.
    const anchor = MercatorCoordinate.fromLngLat(
      [config.longitude, config.latitude],
      config.altitude ?? 0,
    );
    const scale = config.scale ?? 1;
    const [sx, sy, sz] =
      typeof scale === "number" ? [scale, scale, scale] : scale;
    const [rotX, rotY, rotZ] = (config.rotation ?? [0, 0, 0]).map(
      (deg) => (deg * Math.PI) / 180,
    );

    return new three.Matrix4()
      .makeTranslation(anchor.x, anchor.y, anchor.z)
      .scale(
        new three.Vector3(
          metersToMercator * sx,
          metersToMercator * sy,
          metersToMercator * sz,
        ),
      )
      .multiply(new three.Matrix4().makeRotationX(Math.PI / 2 + rotX))
      .multiply(new three.Matrix4().makeRotationY(rotY))
      .multiply(new three.Matrix4().makeRotationZ(rotZ));
  }

  removeModel(id: string): void {
    const entry = this.models.get(id);
    if (!entry) return;
    this.scene?.remove(entry.object);
    disposeObject(entry.object);
    this.models.delete(id);
    this.options.map.triggerRepaint();
  }

  setVisibility(id: string, visible: boolean): void {
    const entry = this.models.get(id);
    if (!entry) return;
    entry.object.visible = visible;
    entry.config.visible = visible;
    this.options.map.triggerRepaint();
  }

  clear(): void {
    for (const id of [...this.models.keys()]) this.removeModel(id);
  }

  destroy(): void {
    this.destroyed = true;
    this.clear();
    this.dracoLoader?.dispose();
    this.dracoLoader = null;
    this.renderer?.dispose();
    this.renderer = null;
    this.scene = null;
    this.camera = null;
    this.initialized = false;
    // The custom layer is removed with the map itself.
  }
}

/**
 * Recursively release GPU resources of a loaded model: geometry,
 * materials and every texture they reference (deduplicated, since
 * one texture may back several materials).
 */
function disposeObject(object: import("three").Object3D): void {
  const textures = new Set<import("three").Texture>();
  object.traverse((child) => {
    const mesh = child as import("three").Mesh;
    if (mesh.geometry) mesh.geometry.dispose();
    const material = mesh.material;
    if (!material) return;
    const list = Array.isArray(material) ? material : [material];
    for (const item of list) {
      for (const key of Object.keys(item)) {
        const value = (item as unknown as Record<string, unknown>)[key];
        if (
          value &&
          typeof value === "object" &&
          (value as { isTexture?: boolean }).isTexture
        ) {
          textures.add(value as import("three").Texture);
        }
      }
      item.dispose();
    }
  });
  for (const texture of textures) texture.dispose();
}
