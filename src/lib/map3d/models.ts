import type {
  CustomLayerInterface,
  CustomRenderMethodInput,
  Map as MapLibreMap,
} from "maplibre-gl";
import { MercatorCoordinate } from "maplibre-gl";

import { isAllowedModelUrl } from "./capabilities";
import type { Map3DError, Model3DConfig } from "./types";

/**
 * Optional GLB/GLTF layer (spec §9).
 *
 * three.js is *dynamically imported on first use* — applications that
 * never place a model never pay for it. Models render through a MapLibre
 * custom layer sharing the map's WebGL2 context.
 *
 * Placement math: `defaultProjectionData.mainMatrix` projects mercator
 * [0..1] world coordinates (x east, y south, z up) to clip space. A glTF
 * model is Y-up, so each model gets T(anchor) · S(unit) · Rx(90°) — the
 * rotation maps three's +Y to mercator up and +Z to north.
 *
 * Security: `isAllowedModelUrl` (capabilities.ts) gates every fetch.
 */

const MODEL_LAYER_ID = "app-map3d-models";

type ThreeModule = typeof import("three");

type ModelEntry = {
  config: Model3DConfig;
  object: import("three").Object3D;
};

export class Model3DLayer {
  private three: ThreeModule | null = null;
  private scene: import("three").Scene | null = null;
  private camera: import("three").Camera | null = null;
  private renderer: import("three").WebGLRenderer | null = null;
  private models = new Map<string, ModelEntry>();
  private initialized = false;
  private destroyed = false;

  constructor(
    private readonly options: {
      map: MapLibreMap;
      allowedHosts?: string[];
      onError?: (error: Map3DError) => void;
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

    try {
      const { GLTFLoader } = await import(
        "three/examples/jsm/loaders/GLTFLoader.js"
      );
      const gltf = await new GLTFLoader().loadAsync(config.modelUrl);
      if (this.destroyed || !this.scene) {
        disposeObject(gltf.scene);
        return;
      }

      const anchor = MercatorCoordinate.fromLngLat(
        [config.longitude, config.latitude],
        config.altitude ?? 0,
      );
      const metersToMercator = anchor.meterInMercatorCoordinateUnits();
      const scale = config.scale ?? 1;
      const [sx, sy, sz] =
        typeof scale === "number" ? [scale, scale, scale] : scale;
      const [rotX, rotY, rotZ] = (config.rotation ?? [0, 0, 0]).map(
        (deg) => (deg * Math.PI) / 180,
      );

      const matrix = new three.Matrix4()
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

      const object = gltf.scene;
      object.matrixAutoUpdate = false;
      object.matrix.copy(matrix);
      object.visible = config.visible !== false;
      scene.add(object);

      this.models.set(config.id, { config, object });
      this.options.map.triggerRepaint();
    } catch (cause) {
      this.options.onError?.({
        code: "model-failed",
        message: `بارگذاری مدل ناموفق بود: ${config.id}`,
        cause,
      });
    }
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
    this.renderer?.dispose();
    this.renderer = null;
    this.scene = null;
    this.camera = null;
    this.initialized = false;
    // The custom layer is removed with the map itself.
  }
}

/** Recursively release GPU resources of a loaded model. */
function disposeObject(object: import("three").Object3D): void {
  object.traverse((child) => {
    const mesh = child as import("three").Mesh;
    if (mesh.geometry) mesh.geometry.dispose();
    const material = mesh.material;
    if (Array.isArray(material)) {
      for (const item of material) item.dispose();
    } else if (material) {
      (material as import("three").Material).dispose();
    }
  });
}
