import type { Geometry } from "geojson";

import type { PinnedBuilding } from "@/lib/map3d";

/**
 * Account sync for 3D-map pins ("نشان‌کردن ملک").
 *
 * Client-side fetch helpers used by the explorer when the user is
 * signed in. The page passes the initial server list as props; these
 * functions keep the account in step afterwards. Failures are silent —
 * the local (localStorage) copy stays authoritative for the session.
 *
 * These helpers are only imported from client components.
 */

export type SavedPinDto = {
  pinId: string;
  kind: "building" | "property";
  name: string;
  lng: number;
  lat: number;
  height: number;
  base: number;
  geometry: Geometry | null;
  note: string | null;
  updatedAt: string;
};

export function savedPinToPinnedBuilding(pin: SavedPinDto): PinnedBuilding {
  return {
    id: pin.pinId,
    kind: pin.kind,
    name: pin.name,
    center: [pin.lng, pin.lat],
    height: pin.height,
    base: pin.base,
    geometry: pin.geometry,
    note: pin.note,
  };
}

/** Upsert one pin on the server (idempotent by pinId). */
export async function savePinToServer(pin: PinnedBuilding): Promise<boolean> {
  try {
    const response = await fetch("/api/saved-buildings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        pinId: pin.id,
        kind: pin.kind,
        name: pin.name,
        lng: pin.center[0],
        lat: pin.center[1],
        height: pin.height,
        base: pin.base,
        geometry: pin.geometry,
        note: pin.note ?? null,
      }),
    });
    return response.ok;
  } catch {
    return false;
  }
}

/** Remove one pin from the server. */
export async function removePinFromServer(pinId: string): Promise<boolean> {
  try {
    const response = await fetch(
      `/api/saved-buildings?pinId=${encodeURIComponent(pinId)}`,
      { method: "DELETE" },
    );
    return response.ok;
  } catch {
    return false;
  }
}
