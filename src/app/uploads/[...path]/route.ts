import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { Readable } from "node:stream";

import type { NextRequest } from "next/server";

import { localUploadDir } from "@/lib/storage";

/**
 * Serves runtime uploads.
 *
 * `next start` snapshots `public/` once at boot (`publicFolderItems` is
 * built from a single recursiveReadDir), so every file written *after*
 * that — i.e. every real upload — 404s on the static layer. Requests the
 * snapshot missed fall through to this handler, which reads the storage
 * directory per request instead. That also covers the Docker layout,
 * where `STORAGE_UPLOAD_DIR` keeps uploads outside `public/` entirely.
 *
 * Files that predate the snapshot keep being served by the static layer;
 * this only ever sees what it could not.
 */

const CONTENT_TYPES: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".avif": "image/avif",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".glb": "model/gltf-binary",
  ".gltf": "model/gltf+json",
};

function notFound(): Response {
  return new Response("Not found", { status: 404 });
}

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> },
) {
  const { path } = await params;

  const root = resolve(localUploadDir());
  const target = resolve(root, ...path);

  // Containment: rejects `..`, absolute jumps and encoded separators —
  // whatever the segment decoded to, it must stay under the root.
  if (target !== root && !target.startsWith(root + sep)) return notFound();

  let size: number;
  try {
    const info = await stat(target);
    if (!info.isFile()) return notFound();
    size = info.size;
  } catch {
    return notFound();
  }

  const contentType =
    CONTENT_TYPES[extname(target).toLowerCase()] ?? "application/octet-stream";

  const body = Readable.toWeb(createReadStream(target));

  return new Response(body as unknown as BodyInit, {
    headers: {
      "Content-Type": contentType,
      "Content-Length": String(size),
      // Upload keys are unique per write (timestamp + random), but a
      // replaced or deleted asset should not outlive its file in caches.
      "Cache-Control": "public, max-age=0",
    },
  });
}
