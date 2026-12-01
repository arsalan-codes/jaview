import { rateLimitKey } from "@/lib/api";
import { logger } from "@/lib/logger";
import { enforceRateLimit } from "@/lib/rate-limit";
import { parseCspViolationReports } from "@/lib/csp-report";

const MAX_REPORT_BYTES = 8 * 1024;

/** Read at most MAX_REPORT_BYTES so the anonymous report route cannot buffer unbounded bodies. */
async function readLimitedBody(request: Request): Promise<string | null> {
  const reader = request.body?.getReader();
  if (!reader) return null;

  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      size += value.byteLength;
      if (size > MAX_REPORT_BYTES) {
        await reader.cancel().catch(() => undefined);
        return null;
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(bytes);
}

/**
 * CSP report collector. Accepts both legacy report-uri and modern
 * Reporting API payloads, but never reflects data or returns errors.
 */
export const POST = async (request: Request) => {
  try {
    await enforceRateLimit(rateLimitKey("csp-report", request), 60, 60_000);
    const body = await readLimitedBody(request);
    if (!body) return new Response(null, { status: 204 });

    const payload: unknown = JSON.parse(body);
    for (const report of parseCspViolationReports(payload)) {
      logger.warn("csp-violation", report);
    }
  } catch {
    // Malformed or rate-limited reports must never surface an error.
  }
  return new Response(null, { status: 204 });
};
