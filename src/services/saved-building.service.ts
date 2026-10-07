import type { Geometry } from "geojson";

import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { MAX_PINS } from "@/lib/map3d/constants";
import type { AuthUser } from "@/lib/rbac";
import type { SavedBuildingInput } from "@/validations/saved-building";

/**
 * SavedBuilding domain service — per-user pins for the 3D map
 * ("نشان‌کردن به عنوان ملک"), kept in sync across devices.
 */

export type SavedBuildingDto = {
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

type SavedBuildingRow = {
  pinId: string;
  kind: string;
  name: string;
  lng: number;
  lat: number;
  height: number;
  base: number;
  geometry: Prisma.JsonValue | null;
  note: string | null;
  updatedAt: Date;
};

function toDto(row: SavedBuildingRow): SavedBuildingDto {
  return {
    pinId: row.pinId,
    kind: row.kind === "property" ? "property" : "building",
    name: row.name,
    lng: row.lng,
    lat: row.lat,
    height: row.height,
    base: row.base,
    geometry: (row.geometry as unknown as Geometry | null) ?? null,
    note: row.note,
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function listSavedBuildings(
  user: AuthUser,
): Promise<SavedBuildingDto[]> {
  const rows = await prisma.savedBuilding.findMany({
    where: { userId: user.id },
    orderBy: { updatedAt: "desc" },
    take: MAX_PINS,
  });
  return rows.map(toDto);
}

export async function upsertSavedBuilding(
  user: AuthUser,
  input: SavedBuildingInput,
): Promise<SavedBuildingDto> {
  const geometry = (input.geometry as Prisma.InputJsonValue | null) ?? Prisma.JsonNull;
  const row = await prisma.savedBuilding.upsert({
    where: { userId_pinId: { userId: user.id, pinId: input.pinId } },
    update: {
      kind: input.kind,
      name: input.name,
      lng: input.lng,
      lat: input.lat,
      height: input.height,
      base: input.base,
      geometry,
      note: input.note,
    },
    create: {
      userId: user.id,
      pinId: input.pinId,
      kind: input.kind,
      name: input.name,
      lng: input.lng,
      lat: input.lat,
      height: input.height,
      base: input.base,
      geometry,
      note: input.note,
    },
  });
  return toDto(row);
}

export async function deleteSavedBuilding(
  user: AuthUser,
  pinId: string,
): Promise<void> {
  await prisma.savedBuilding.deleteMany({
    where: { userId: user.id, pinId },
  });
}
