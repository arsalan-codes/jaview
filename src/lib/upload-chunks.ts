import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Stateless, session-bound tokens for chunked model uploads.
 *
 * A large model cannot pass through a single serverless request body
 * (~4.5MB cap), so the browser sends it in ≤4MiB slices that the API
 * stores as temporary chunk objects; the final "complete" call
 * assembles, validates and stores the real file. The upload id alone
 * would let any signed-in user touch someone else's in-flight chunks,
 * so init hands out an HMAC(uploadId + ownerId) that part/complete/
 * abort must present back. Server-side state stays at zero.
 */
export function chunkUploadToken(uploadId: string, ownerId: string): string {
  const secret = process.env.AUTH_SECRET ?? "malekano-dev-secret";
  return createHmac("sha256", secret).update(`model-chunks:${uploadId}:${ownerId}`).digest("hex");
}

export function verifyChunkUploadToken(
  uploadId: string,
  ownerId: string,
  token: string,
): boolean {
  const expected = Buffer.from(chunkUploadToken(uploadId, ownerId));
  const provided = Buffer.from(String(token ?? ""));
  if (expected.length !== provided.length) return false;
  return timingSafeEqual(expected, provided);
}

/** Storage prefix holding one upload's temporary chunk objects. */
export function chunkPrefix(uploadId: string): string {
  // `chunks/<uploadId>` — never served through the file proxy; the
  // upload id is unguessable (timestamp + random) and token-bound.
  return `chunks/${uploadId}`;
}

/** Zero-padded object key for one chunk index under a prefix. */
export function chunkKey(prefix: string, index: number): string {
  return `${prefix}/${String(index).padStart(4, "0")}`;
}
