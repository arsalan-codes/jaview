import { Marker } from "maplibre-gl";
import type { Map as MapLibreMap } from "maplibre-gl";

import type { Map3DMarker } from "./types";

/**
 * Property/application markers (spec §9: application data layer).
 *
 * One lightweight DOM element per marker (never per building — buildings
 * are GPU-rendered by MapLibre). Content is set via textContent only, so
 * untrusted titles can never inject HTML.
 */

export class MarkerLayer {
  private markers: Marker[] = [];

  constructor(
    private readonly map: MapLibreMap,
    private readonly onActivate?: (id: string) => void,
  ) {}

  add(markers: Map3DMarker[]): void {
    this.clear();
    for (const item of markers) {
      const element = document.createElement("button");
      element.type = "button";
      element.className = "amlak3d-marker";
      element.setAttribute(
        "aria-label",
        `مشاهده ملک: ${item.title}`,
      );
      element.title = item.title;

      const dot = document.createElement("span");
      dot.className = "amlak3d-marker-dot";
      element.appendChild(dot);

      element.addEventListener("click", (event) => {
        event.stopPropagation();
        this.onActivate?.(item.id);
      });

      const marker = new Marker({ element, anchor: "bottom" })
        .setLngLat([item.longitude, item.latitude])
        .addTo(this.map);
      this.markers.push(marker);
    }
  }

  clear(): void {
    for (const marker of this.markers) marker.remove();
    this.markers = [];
  }

  destroy(): void {
    this.clear();
  }
}
