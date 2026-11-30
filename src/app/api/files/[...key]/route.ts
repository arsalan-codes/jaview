import { getStorage } from "@/lib/storage";
import { isStorableKey } from "@/lib/file-url";
import { parseByteRangeHeader } from "@/lib/byte-range";
import { logger } from "@/lib/logger";

/**
 * /api/files/<key> — same-origin proxy for the PRIVATE object-storage
 * bucket (Backblaze B2 via the S3 driver).
 *
 * The bucket is not publicly readable, so raw bucket URLs 401 for
 * visitors. This route authorizes the read with the server's own
 * credentials and streams the bytes. Upload keys are unique per object
 * (`<year>/<timestamp>-<random>.<ext>`), so responses are safe to cache
 * immutably. The key grammar is validated before any storage call —
 * no traversal, no bucket listing, nothing beyond our own uploads.
 */
export const runtime = "nodejs";

async function serve(
  request: Request,
  ctx: { params: Promise<{ key: string[] }> },
): Promise<Response> {
  const { key: segments } = await ctx.params;
  const key = (segments ?? []).join("/");

  if (!isStorableKey(key)) {
    return new Response("Not found", { status: 404 });
  }

  try {
    const storage = getStorage();
    const metadata = await storage.head(key);
    if (!metadata) return new Response("Not found", { status: 404 });

    const baseHeaders = new Headers({
      "Content-Type": metadata.contentType,
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
      "Accept-Ranges": "bytes",
    });

    const rangeHeader = request.headers.get("range");
    if (rangeHeader) {
      const range = parseByteRangeHeader(rangeHeader, metadata.contentLength);
      if (!range) {
        return new Response(null, {
          status: 416,
          headers: {
            "Content-Range": `bytes */${metadata.contentLength}`,
            "Accept-Ranges": "bytes",
          },
        });
      }

      const expectedLength = range.end - range.start + 1;
      baseHeaders.set("Content-Length", String(expectedLength));
      baseHeaders.set(
        "Content-Range",
        `bytes ${range.start}-${range.end}/${metadata.contentLength}`,
      );

      // HEAD with Range returns the same status/headers as GET, without
      // opening an object stream.
      if (request.method === "HEAD") {
        return new Response(null, { status: 206, headers: baseHeaders });
      }

      const file = await storage.read(key, range);
      if (!file) return new Response("Not found", { status: 404 });
      if (file.contentRange) baseHeaders.set("Content-Range", file.contentRange);
      if (file.contentLength !== null) {
        baseHeaders.set("Content-Length", String(file.contentLength));
      }
      return new Response(file.stream, { status: 206, headers: baseHeaders });
    }

    baseHeaders.set("Content-Length", String(metadata.contentLength));
    if (request.method === "HEAD") {
      return new Response(null, { status: 200, headers: baseHeaders });
    }

    const file = await storage.read(key);
    if (!file) return new Response("Not found", { status: 404 });
    return new Response(file.stream, { status: 200, headers: baseHeaders });

  } catch (error) {
    logger.error("File proxy read failed", {
      key,
      message: error instanceof Error ? error.message : String(error),
    });
    return new Response("Storage error", { status: 502 });
  }
}

export const GET = serve;
export const HEAD = serve;
