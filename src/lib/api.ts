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

export function getClientIp(request: Request): string | null {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim() ?? null;
  return request.headers.get("x-real-ip");
}
