import { ZodError, type ZodType } from "zod";

import { AppError, validationError } from "@/lib/errors";
import { logger } from "@/lib/logger";

/**
 * Shared plumbing for all API route handlers:
 * error -> safe JSON response, request parsing + validation helpers.
 *
 * Users never see stack traces: AppError/ZodError map to structured codes and
 * everything else becomes a generic 500 with the details logged server-side.
 */

export function toErrorResponse(error: unknown): Response {
  if (error instanceof AppError) {
    if (error.status >= 500) {
      logger.error(error.message, { code: error.code, details: error.details });
    } else {
      logger.warn(error.message, { code: error.code });
    }
    return Response.json(
      {
        error: {
          code: error.code,
          message: error.message,
          ...(error.details !== undefined ? { details: error.details } : {}),
        },
      },
      { status: error.status },
    );
  }

  if (error instanceof ZodError) {
    const details = error.issues.map((issue) => ({
      path: issue.path.join("."),
      message: issue.message,
    }));
    logger.warn("Validation failed", { details });
    return Response.json(
      {
        error: {
          code: "VALIDATION_ERROR",
          message: "اطلاعات ورودی معتبر نیست.",
          details,
        },
      },
      { status: 400 },
    );
  }

  logger.error("Unhandled API error", {
    message: error instanceof Error ? error.message : String(error),
    stack: error instanceof Error ? error.stack : undefined,
  });

  return Response.json(
    {
      error: {
        code: "INTERNAL_ERROR",
        message: "خطایی رخ داد. لطفاً دوباره تلاش کنید.",
      },
    },
    { status: 500 },
  );
}

/** Wrap a route handler so every thrown error becomes a safe response. */
export function apiHandler<Ctx>(
  handler: (request: Request, ctx: Ctx) => Promise<Response>,
) {
  return async (request: Request, ctx: Ctx): Promise<Response> => {
    try {
      return await handler(request, ctx);
    } catch (error) {
      return toErrorResponse(error);
    }
  };
}

export function jsonOk<T>(data: T, status = 200): Response {
  return Response.json({ data }, { status });
}

/** Read + validate a JSON body. Throws VALIDATION_ERROR with field details. */
export async function parseBody<T>(
  request: Request,
  schema: ZodType<T>,
): Promise<T> {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    throw validationError("بدنه درخواست باید JSON معتبر باشد.");
  }
  return schema.parse(raw);
}

/** Read + validate URL search params. */
export function parseQuery<T>(request: Request, schema: ZodType<T>): T {
  const url = new URL(request.url);
  const raw: Record<string, string> = {};
  url.searchParams.forEach((value, key) => {
    raw[key] = value;
  });
  return schema.parse(raw);
}

/**
 * Best-effort client IP, used to key rate limits.
 *
 * `x-forwarded-for` is a list that grows to the right: the leftmost entries
 * are whatever the *client* chose to put there, and each proxy appends the
 * address it actually received the connection from. Reading the leftmost
 * entry — the previous behaviour — therefore handed every caller a fresh
 * identity per request and made the rate limits trivial to bypass (verified:
 * twelve requests with a rotating forged header never reached 429).
 *
 * So we count trusted hops in from the right. `TRUSTED_PROXY_HOPS` is `1` by
 * default because this app is served by `node server.js` over plain HTTP —
 * something (nginx, a load balancer, a CDN) has to terminate TLS in front of
 * it, and that proxy is what appends the real peer address. Set it to `0`
 * when the app is reached directly, which means any `x-forwarded-for` is
 * client-supplied and must be ignored.
 *
 * Note Next.js only fills this header when it is *absent*
 * (`??= socket.remoteAddress`), so it never repairs a forged value for us.
 */
export function getClientIp(request: Request): string | null {
  const rawHops = process.env.TRUSTED_PROXY_HOPS ?? "1";
  const hops = Number.parseInt(rawHops, 10);
  const trustedHops = Number.isNaN(hops) || hops < 0 ? 1 : hops;

  if (trustedHops > 0) {
    const forwarded = request.headers.get("x-forwarded-for");
    if (forwarded) {
      const parts = forwarded
        .split(",")
        .map((part) => part.trim())
        .filter(Boolean);
      const client = parts[parts.length - trustedHops];
      if (client) return client;
    }
  }

  // No usable forwarding header. `x-real-ip` is set by the same trusted
  // proxy, so it is only worth consulting when we do trust a proxy.
  if (trustedHops > 0) {
    const real = request.headers.get("x-real-ip")?.trim();
    if (real) return real;
  }

  return null;
}

/**
 * Rate-limit bucket key for a request: `<scope>:<client ip>`.
 *
 * Falls back to a shared `unknown` bucket when the client cannot be
 * identified. That is deliberate — a shared bucket must never be fed by
 * ordinary traffic, which is why login and registration only record *failed*
 * attempts against it.
 */
export function rateLimitKey(scope: string, request: Request): string {
  return `${scope}:${getClientIp(request) ?? "unknown"}`;
}
