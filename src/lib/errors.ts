/**
 * Typed application errors.
 *
 * API routes never leak stack traces: `toApiResponse` converts these into
 * safe JSON payloads, and unknown errors become a generic 500.
 */

export type ApiErrorCode =
  | "VALIDATION_ERROR"
  | "UNAUTHENTICATED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "CONFLICT"
  | "RATE_LIMITED"
  | "PAYLOAD_TOO_LARGE"
  | "BAD_REQUEST"
  | "INTERNAL_ERROR";

const STATUS_BY_CODE: Record<ApiErrorCode, number> = {
  VALIDATION_ERROR: 400,
  BAD_REQUEST: 400,
  UNAUTHENTICATED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  RATE_LIMITED: 429,
  PAYLOAD_TOO_LARGE: 413,
  INTERNAL_ERROR: 500,
};

export class AppError extends Error {
  readonly code: ApiErrorCode;
  readonly status: number;
  readonly details?: unknown;

  constructor(code: ApiErrorCode, message: string, details?: unknown) {
    super(message);
    this.name = "AppError";
    this.code = code;
    this.status = STATUS_BY_CODE[code];
    this.details = details;
  }
}

export const badRequest = (message: string, details?: unknown) =>
  new AppError("BAD_REQUEST", message, details);

export const validationError = (message: string, details?: unknown) =>
  new AppError("VALIDATION_ERROR", message, details);

export const unauthenticated = (
  message = "برای انجام این عملیات باید وارد حساب خود شوید.",
) => new AppError("UNAUTHENTICATED", message);

export const forbidden = (
  message = "شما به این عملیات دسترسی ندارید.",
) => new AppError("FORBIDDEN", message);

export const notFound = (message = "مورد مورد نظر پیدا نشد.") =>
  new AppError("NOT_FOUND", message);

export const conflict = (message: string) => new AppError("CONFLICT", message);

export const rateLimited = (
  message = "تعداد درخواست‌ها بیش از حد مجاز است. کمی بعد دوباره تلاش کنید.",
) => new AppError("RATE_LIMITED", message);

export const internalError = (
  message = "خطایی رخ داد. لطفاً دوباره تلاش کنید.",
) => new AppError("INTERNAL_ERROR", message);
