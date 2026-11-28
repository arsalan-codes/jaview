import { getStorage } from "@/lib/storage";
import { isStorableKey } from "@/lib/file-url";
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
    const file = await getStorage().read(key);
    if (!file) return new Response("Not found", { status: 404 });

    const headers = new Headers({
      "Content-Type": file.contentType,
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    });
    if (file.contentLength !== null) {
      headers.set("Content-Length", String(file.contentLength));
    }

    // HEAD must return the same metadata as GET without a response body.
    // Cancel the upstream object stream so S3/R2 does not keep a socket open.
    if (request.method === "HEAD") {
      await file.stream.cancel().catch(() => undefined);
      return new Response(null, { headers });
    }
    return new Response(file.stream, { headers });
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
