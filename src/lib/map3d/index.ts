/**
 * Map3D — reusable interactive 3D map engine (MapLibre GL + OpenFreeMap).
 *
 * Public surface of the module. Import engine pieces from here; the
 * React binding lives in `@/components/map3d`.
 */

export { MapManager, type MapManagerOptions } from "./manager";
export { CameraController } from "./camera";
export { MarkerLayer } from "./markers";
export { Model3DLayer } from "./models";
export {
  applyPropertyFootprint,
  buildPropertyFootprintFeature,
  removePropertyFootprint,
} from "./footprint";
export { TerrainController } from "./terrain";
export { detectWebGLSupport, isAllowedModelUrl, defaultAllowedModelHosts } from "./capabilities";
export {
  DEFAULT_HEIGHT_CONFIG,
  PITCH_2D,
  PITCH_3D,
  type Bounds,
  type BuildingInfo,
  type BuildingKind,
  type CameraDefaults,
  type HeightBasis,
  type HeightConfig,
  type LngLat,
  type Map3DError,
  type Map3DErrorCode,
  type Map3DEvent,
  type Map3DEventListener,
  type Map3DMarker,
  type Model3DConfig,
  type PinnedBuilding,
  type PinnedKind,
} from "./types";
export {
  DEFAULT_MAP_PROVIDER_ID,
  JAVIEW_MAP,
  OSM_ATTRIBUTION,
  SATELLITE_IMAGERY,
  getMapProvider,
  listMapProviders,
  registerMapProvider,
  type MapProvider,
  type TerrainProviderConfig,
} from "./provider";
export {
  buildingBaseHeightExpression,
  buildingHeightExpression,
  resolveBaseHeight,
  resolveBuildingHeight,
  resolveLevels,
  type ResolvedHeight,
} from "./height";
export {
  featureFallbackId,
  geometryBounds,
  geometryCenter,
  isLngLat,
  isLinearRing,
  isValidFeature,
  isValidGeometry,
  isValidPosition,
  sanitizeProperties,
  validateFeatureCollection,
  type FeatureValidationResult,
} from "./geo";
export {
  add3DBuildings,
  buildingsLayerSpec,
  detectBuildingSource,
  remove3DBuildings,
  setBuildingsVisible,
  type BuildingSourceInfo,
} from "./buildings";
export {
  addCustomBuildings,
  prepareCustomBuildings,
  setCustomBuildingsData,
  setCustomBuildingsVisible,
  type CustomBuildingsResult,
} from "./custom-buildings";
export { HighlightController, buildHighlightFeature } from "./highlight";
export {
  PinnedLayer,
  buildPinnedFeature,
  parsePins,
  pinFromBuildingInfo,
  pinFromProperty,
  removePin,
  serializePins,
  upsertPin,
} from "./pins";
export {
  MapInteractionManager,
  buildingInfoFromGeoJSONFeature,
  featureToBuildingInfo,
  type InteractionDeps,
} from "./interaction";
export {
  BUILDINGS_LAYER_ID,
  CUSTOM_BUILDINGS_LAYER_ID,
  CUSTOM_BUILDINGS_SOURCE,
  HIGHLIGHT_SOURCE,
  PINS_BUILDING_ID,
  PINS_PROPERTY_ID,
  PINS_SOURCE,
  PINS_STORAGE_KEY,
} from "./constants";
