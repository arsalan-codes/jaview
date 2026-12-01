import { createHmac, timingSafeEqual } from "node:crypto";

import { FILE_PROXY_PREFIX, isStorableKey } from "@/lib/file-url";

const TOKEN_TTL_MS = 60 * 60 * 1000;
const MAX_TOKEN_FUTURE_SECONDS = 60 * 60 + 5;
const MAX_TOKEN_LENGTH = 2_048;

type PrivateFileClaims = {
  key: string;
  ownerId: string;
  expiresAt: number;
};

function signingSecret(): string | null {
  const secret =
    process.env.FILE_PROXY_SECRET?.trim() ||
    process.env.AUTH_SECRET?.trim() ||
    "";
  return secret.length >= 32 ? secret : null;
}

/**
 * Create a one-hour bearer token for one exact model key and owner.
 * The signature covers both values and expiry; tokens cannot be moved
 * to another object or account.
 */
export function createPrivateFileToken(
  key: string,
  ownerId: string,
  now = Date.now(),
): string {
  if (!isStorableKey(key)) {
    throw new Error("Cannot sign an invalid storage key.");
  }
  if (!ownerId || ownerId.length > 128) {
    throw new Error("Cannot sign a private file without a valid owner.");
  }

  const secret = signingSecret();
  if (!secret) {
    throw new Error("FILE_PROXY_SECRET or a 32-character AUTH_SECRET is required.");
  }

  const claims: PrivateFileClaims = {
    key,
    ownerId,
    expiresAt: Math.floor((now + TOKEN_TTL_MS) / 1000),
  };
  const payload = Buffer.from(JSON.stringify(claims), "utf8").toString("base64url");
  const signature = createHmac("sha256", secret).update(payload).digest("base64url");
  return `${payload}.${signature}`;
}

/**
 * Verify a private model-file bearer token. This returns only its owner
 * claim; the route must still load the database row and compare the
 * claim against the row's current owner.
 */
export function verifyPrivateFileToken(
  token: string | null | undefined,
  expectedKey: string,
  now = Date.now(),
): { ownerId: string; expiresAt: number } | null {
  if (!token || token.length > MAX_TOKEN_LENGTH || !isStorableKey(expectedKey)) {
    return null;
  }

  const secret = signingSecret();
  if (!secret) return null;

  const parts = token.split(".");
  if (parts.length !== 2 || !parts[0] || !parts[1]) return null;

  const [payload, encodedSignature] = parts;
  const expectedSignature = createHmac("sha256", secret).update(payload).digest();
  let actualSignature: Buffer;
  try {
    actualSignature = Buffer.from(encodedSignature, "base64url");
  } catch {
    return null;
  }
  if (
    actualSignature.length !== expectedSignature.length ||
    !timingSafeEqual(actualSignature, expectedSignature)
  ) {
    return null;
  }

  try {
    const raw = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as unknown;
    if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return null;

    const claims = raw as Record<string, unknown>;
    if (
      claims.key !== expectedKey ||
      typeof claims.ownerId !== "string" ||
      claims.ownerId.length === 0 ||
      claims.ownerId.length > 128 ||
      typeof claims.expiresAt !== "number" ||
      !Number.isSafeInteger(claims.expiresAt)
    ) {
      return null;
    }

    const nowSeconds = Math.floor(now / 1000);
    if (
      claims.expiresAt <= nowSeconds ||
      claims.expiresAt > nowSeconds + MAX_TOKEN_FUTURE_SECONDS
    ) {
      return null;
    }

    return { ownerId: claims.ownerId, expiresAt: claims.expiresAt };
  } catch {
    return null;
  }
}

/** Same-origin URL keeps private model delivery behind the authenticated proxy. */
export function createPrivateFileUrl(key: string, ownerId: string): string {
  const token = createPrivateFileToken(key, ownerId);
  return `${FILE_PROXY_PREFIX}${key}?token=${encodeURIComponent(token)}`;
}
