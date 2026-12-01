import { randomBytes } from "node:crypto";

import { getSessionUser } from "@/lib/auth";
import { canReadModelFile } from "@/lib/file-access";
import { isStorableKey } from "@/lib/file-url";
import { verifyPrivateFileToken } from "@/lib/private-file-token";
import { prisma } from "@/lib/prisma";
import { getStorage } from "@/lib/storage";
import { parseByteRangesHeader, type StorageByteRange } from "@/lib/byte-range";
import { logger } from "@/lib/logger";

/**
 * /api/files/<key> — same-origin proxy for the PRIVATE object-storage
 * bucket (Backblaze B2 via the S3 driver).
 *
 * The bucket is not publicly readable, so raw bucket URLs 401 for
 * visitors. This route authorizes the read with the server's own
 * credentials and streams the bytes. Upload keys are unique per object
 * (<year>/<timestamp>-<random>.<ext>), so responses are safe to cache
 * immutably. The key grammar is validated before any storage call — no
 * traversal, no bucket listing, nothing beyond our own uploads.
 */
export const runtime = "nodejs";

function multipartContentLength(
  boundary: string,
  contentType: string,
  ranges: StorageByteRange[],
  totalSize: number,
): number {
  const encoder = new TextEncoder();
  let length = 0;
  for (const range of ranges) {
    const header =
      `--${boundary}\r\n` +
      `Content-Type: ${contentType}\r\n` +
      `Content-Range: bytes ${range.start}-${range.end}/${totalSize}\r\n\r\n`;
    length += encoder.encode(header).byteLength;
    length += range.end - range.start + 1;
    length += 2; // CRLF after each range body.
  }
  length += encoder.encode(`--${boundary}--\r\n`).byteLength;
  return length;
}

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
    const isModelFile = /\.(?:glb|gltf)$/i.test(key);
    const modelAsset = isModelFile
      ? await prisma.modelAsset.findUnique({
          where: { key },
          select: {
            ownerId: true,
            status: true,
            properties: {
              where: { status: "PUBLISHED" },
              select: { id: true },
              take: 1,
            },
          },
        })
      : null;

    // Model objects must have a live database record. Never expose an
    // orphaned/staging GLB merely because its storage key is well-formed.
    if (isModelFile && (!modelAsset || modelAsset.status !== "ready")) {
      return new Response("Not found", { status: 404 });
    }

    const publishedModel = Boolean(modelAsset?.properties.length);
    if (modelAsset && !publishedModel) {
      const token = verifyPrivateFileToken(
        new URL(request.url).searchParams.get("token"),
        key,
      );
      const user = token?.ownerId === modelAsset.ownerId
        ? null
        : await getSessionUser();

      if (!canReadModelFile({
        ownerId: modelAsset.ownerId,
        published: false,
        signedOwnerId: token?.ownerId ?? null,
        user: user ? { id: user.id, role: user.role } : null,
      })) {
        // Conceal whether a private model key exists.
        return new Response("Not found", { status: 404 });
      }
    }

    const metadata = await storage.head(key);
    if (!metadata) return new Response("Not found", { status: 404 });

    const baseHeaders = new Headers({
      "Content-Type": metadata.contentType,
      "Cache-Control": modelAsset && !publishedModel
        ? "private, no-store"
        : "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
      "Accept-Ranges": "bytes",
    });

    const rangeHeader = request.headers.get("range");
    if (rangeHeader) {
      const ranges = parseByteRangesHeader(rangeHeader, metadata.contentLength);
      if (!ranges) {
        return new Response(null, {
          status: 416,
          headers: {
            "Content-Range": `bytes */${metadata.contentLength}`,
            "Accept-Ranges": "bytes",
          },
        });
      }

      // Capture the validated, non-null values for use inside the lazy stream generator.
      const selectedRanges: StorageByteRange[] = ranges;
      const selectedMetadata = metadata;

      if (selectedRanges.length > 1) {
        const boundary = randomBytes(12).toString("hex");
        const rangeHeaders = new Headers(baseHeaders);
        rangeHeaders.set(
          "Content-Type",
          `multipart/byteranges; boundary=${boundary}`,
        );
        rangeHeaders.set(
          "Content-Length",
          String(
            multipartContentLength(
              boundary,
              selectedMetadata.contentType,
              selectedRanges,
              selectedMetadata.contentLength,
            ),
          ),
        );

        // HEAD mirrors the multipart GET metadata without opening storage streams.
        if (request.method === "HEAD") {
          return new Response(null, { status: 206, headers: rangeHeaders });
        }

        const encoder = new TextEncoder();
        async function* multipartBody(): AsyncGenerator<Uint8Array> {
          for (const range of selectedRanges) {
            const file = await storage.read(key, range);
            if (!file) throw new Error("A requested file range could not be read.");

            const partHeader =
              `--${boundary}\r\n` +
              `Content-Type: ${selectedMetadata.contentType}\r\n` +
              `Content-Range: bytes ${range.start}-${range.end}/${selectedMetadata.contentLength}\r\n\r\n`;
            yield encoder.encode(partHeader);

            const reader = file.stream.getReader();
            try {
              for (;;) {
                const { done, value } = await reader.read();
                if (done) break;
                if (value) yield value;
              }
            } finally {
              await reader.cancel().catch(() => undefined);
              reader.releaseLock();
            }
            yield encoder.encode("\r\n");
          }
          yield encoder.encode(`--${boundary}--\r\n`);
        }

        const iterator = multipartBody();
        const body = new ReadableStream<Uint8Array>({
          async pull(controller) {
            try {
              const next = await iterator.next();
              if (next.done) controller.close();
              else controller.enqueue(next.value);
            } catch (error) {
              controller.error(error);
            }
          },
          async cancel() {
            await iterator.return(undefined);
          },
        });

        return new Response(body, { status: 206, headers: rangeHeaders });
      }

      const range = ranges[0];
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
