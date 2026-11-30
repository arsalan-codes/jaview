import { rateLimitKey } from "@/lib/api";
import { logger } from "@/lib/logger";
import { enforceRateLimit } from "@/lib/rate-limit";

/**
 * CSP violation report collector (SEC-07).
 *
 * The Content-Security-Policy ships in Report-Only mode first; browsers
 * POST what the policy *would* block here so it can be tightened into
 * an enforcing CSP without breakage. The endpoint is deliberately
 * silent (204), rate-limited, and never an error surface.
 */
export const POST = async (request: Request) => {
  try {
    await enforceRateLimit(rateLimitKey("csp-report", request), 60, 60_000);
    const report = (await request.json()) as {
      "document-uri"?: string;
      "violated-directive"?: string;
      "blocked-uri"?: string;
    } | null;
    if (report && typeof report === "object") {
      logger.warn("csp-violation", {
        documentUri: report["document-uri"],
        directive: report["violated-directive"],
        blockedUri: report["blocked-uri"],
      });
    }
  } catch {
    // Malformed or rate-limited reports must never surface an error.
  }
  return new Response(null, { status: 204 });
};
