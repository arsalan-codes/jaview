/**
 * Shared layer ids and visual constants of the Map3D engine.
 * Kept in one place so renderers, interactions and tests agree.
 */

export const BUILDINGS_LAYER_ID = "app-3d-buildings";
export const CUSTOM_BUILDINGS_SOURCE = "app-custom-buildings";
export const CUSTOM_BUILDINGS_LAYER_ID = "app-custom-buildings-extrusion";
export const CUSTOM_BUILDINGS_OUTLINE_ID = "app-custom-buildings-outline";
export const HIGHLIGHT_SOURCE = "app-map3d-highlight";
export const HIGHLIGHT_EXTRUSION_ID = "app-map3d-highlight-extrusion";
export const HIGHLIGHT_HOVER_ID = "app-map3d-highlight-hover";
export const HIGHLIGHT_LINE_ID = "app-map3d-highlight-line";
export const HIGHLIGHT_POINT_ID = "app-map3d-highlight-point";
export const MARKER_SOURCE = "app-map3d-markers";

/** Progressive 3D: extrusion layer fades in from z15 and is solid at z16. */
export const BUILDINGS_MIN_ZOOM = 15;
export const BUILDINGS_FULL_OPACITY_ZOOM = 16;

/** Neutral building tone — calm against Liberty/Dark basemaps. */
export const BUILDING_COLOR = "#d7dde4";
export const BUILDING_OPACITY = 0.78;

/** Highlight palette (single accent family, colour-blind safe ordering). */
export const HOVER_COLOR = "#7db0f5";
export const SELECTED_COLOR = "#2563eb";
export const CUSTOM_BUILDING_COLOR = "#0f766e";
export const CUSTOM_BUILDING_OUTLINE = "#115e59";

/** Light rig for fill-extrusion depth perception. */
export const MAP_LIGHT = {
  anchor: "viewport" as const,
  color: "#ffffff",
  intensity: 0.35,
};
