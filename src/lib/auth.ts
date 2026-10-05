import { randomBytes } from "node:crypto";

import bcrypt from "bcryptjs";
import { cookies } from "next/headers";

import type { Role } from "@/generated/prisma/enums";
import { forbidden, unauthenticated } from "@/lib/errors";
import { logger } from "@/lib/logger";
import type { AuthUser } from "@/lib/rbac";
import { prisma } from "@/lib/prisma";
import {
  SESSION_COOKIE,
  SESSION_TTL_SECONDS,
  signSessionToken,
  verifySessionToken,
} from "@/lib/session-token";

export { SESSION_COOKIE, SESSION_TTL_SECONDS, verifySessionToken };

/**
 * Session-based authentication.
 *
 * - Passwords: bcrypt (cost 12).
 * - Session: random token persisted in the DB (revocable) + a signed JWT in an
 *   httpOnly cookie carrying { sub: userId, sid: sessionId }.
 * - Cookies: httpOnly, sameSite=lax, secure in production.
 */

const BCRYPT_COST = 12;

export function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, BCRYPT_COST);
}

export function verifyPassword(
  plain: string,
  hash: string,
): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}

function cookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  };
}

export async function createSession(
  userId: string,
  meta?: { userAgent?: string | null; ip?: string | null },
): Promise<{ id: string; token: string }> {
  const rawToken = randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + SESSION_TTL_SECONDS * 1000);

  const session = await prisma.session.create({
    data: {
      token: rawToken,
      userId,
      expiresAt,
      userAgent: meta?.userAgent ?? null,
      ip: meta?.ip ?? null,
    },
    select: { id: true, token: true },
  });

  const jwt = await signSessionToken(userId, session.id);

  const store = await cookies();
  store.set(SESSION_COOKIE, jwt, cookieOptions());

  await prisma.user.update({
    where: { id: userId },
    data: { lastLoginAt: new Date() },
  });

  return { id: session.id, token: session.token };
}

export async function destroySession(): Promise<void> {
  const store = await cookies();
  const jwt = store.get(SESSION_COOKIE)?.value;
  if (jwt) {
    const session = await verifySessionToken(jwt);
    if (session) {
      await prisma.session
        .deleteMany({ where: { id: session.sessionId } })
        .catch(() => undefined);
    }
  }
  store.delete(SESSION_COOKIE);
}

/** Revoke every session of a user (used after password change / disable). */
export async function destroyAllSessions(userId: string): Promise<void> {
  await prisma.session.deleteMany({ where: { userId } });
}

export async function getSessionUser(): Promise<AuthUser | null> {
  const store = await cookies();
  const jwt = store.get(SESSION_COOKIE)?.value;
  if (!jwt) return null;

  const sessionClaims = await verifySessionToken(jwt);
  if (!sessionClaims) return null;
  const sid = sessionClaims.sessionId;

  const session = await prisma.session.findUnique({
    where: { id: sid },
    select: {
      id: true,
      expiresAt: true,
      user: {
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
          role: true,
          status: true,
          avatarUrl: true,
          agentProfile: { select: { id: true } },
        },
      },
    },
  });

  if (!session) return null;
  if (session.expiresAt.getTime() < Date.now()) {
    await prisma.session
      .delete({ where: { id: session.id } })
      .catch(() => undefined);
    return null;
  }
  if (session.user.status === "DISABLED") return null;

  // Touch last seen (best effort, never blocks the request).
  prisma.session
    .update({ where: { id: session.id }, data: { lastSeenAt: new Date() } })
    .catch((error) =>
      logger.debug("session lastSeenAt update failed", { error }),
    );

  return {
    id: session.user.id,
    name: session.user.name,
    email: session.user.email,
    phone: session.user.phone,
    role: session.user.role as Role,
    status: session.user.status,
    avatarUrl: session.user.avatarUrl,
    agentProfileId: session.user.agentProfile?.id ?? null,
  };
}

/** Throws UNAUTHENTICATED if there is no active session. */
export async function requireUser(): Promise<AuthUser> {
  const user = await getSessionUser();
  if (!user) throw unauthenticated();
  return user;
}

/** Throws FORBIDDEN unless the session has one of the given roles. */
export async function requireRole(
  ...roles: Role[]
): Promise<AuthUser> {
  const user = await requireUser();
  if (!roles.includes(user.role)) throw forbidden();
  return user;
}
