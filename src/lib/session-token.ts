import { SignJWT, jwtVerify } from "jose";

/**
 * Stateless session JWT helpers — edge-safe (no Node-only
 * imports, no next/headers, no Prisma). Used by both the
 * auth service (Node runtime) and the edge proxy.
 */

function getSecret(): Uint8Array {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 16) {
    throw new Error(
      "AUTH_SECRET is missing or too short (minimum 16 characters).",
    );
  }
  return new TextEncoder().encode(secret);
}

export const SESSION_COOKIE = "amlakplus_session";
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 days

export async function signSessionToken(
  userId: string,
  sessionId: string,
): Promise<string> {
  return new SignJWT({ sid: sessionId })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_TTL_SECONDS}s`)
    .sign(getSecret());
}

export async function verifySessionToken(
  jwt: string,
): Promise<{ userId: string; sessionId: string } | null> {
  try {
    const { payload } = await jwtVerify(jwt, getSecret());
    if (typeof payload.sub !== "string" || typeof payload.sid !== "string") {
      return null;
    }
    return { userId: payload.sub, sessionId: payload.sid };
  } catch {
    return null;
  }
}
