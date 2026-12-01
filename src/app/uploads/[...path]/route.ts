import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { Readable } from "node:stream";

import type { NextRequest } from "next/server";

import { isPrivateModelKey, isStorableKey } from "@/lib/file-url";
import { localUploadDir } from "@/lib/storage";

/**
 * Serves only public runtime media. Model files are served through
 * /api/files where owner and published-property authorization is enforced.
 * Nested temporary chunk keys are never public upload URLs.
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
};

function notFound(): Response {
  return new Response("Not found", { status: 404 });
}

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> },
) {
  const { path } = await params;
  const key = (path ?? []).join("/");

  // This route must never serve private model objects or nested chunk keys.
  if (!isStorableKey(key) || isPrivateModelKey(key)) return notFound();

  const root = resolve(localUploadDir());
  const target = resolve(root, key);

  // Containment: rejects traversal and encoded path jumps.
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
      "Cache-Control": "public, max-age=0",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
