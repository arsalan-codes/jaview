import { hashPassword, verifyPassword } from "@/lib/auth";
import type { Role } from "@/generated/prisma/enums";
import { conflict, notFound, unauthenticated } from "@/lib/errors";
import { logger } from "@/lib/logger";
import { prisma } from "@/lib/prisma";
import { AuthUser } from "@/lib/rbac";

import type {
  ChangePasswordInput,
  ForgotPasswordInput,
  LoginInput,
  ProfileInput,
  RegisterInput,
  ResetPasswordInput,
} from "@/validations/auth";

/**
 * Authentication & profile service.
 *
 * All password/account operations are server-only.
 */

export async function register(input: RegisterInput): Promise<AuthUser> {
  const existing = await prisma.user.findFirst({
    where: { OR: [{ email: input.email }] },
    select: { id: true },
  });
  if (existing) {
    throw conflict("حسابی با این ایمیل از قبل وجود دارد.");
  }

  if (input.phone) {
    const phoneTaken = await prisma.user.findFirst({
      where: { phone: input.phone },
      select: { id: true },
    });
    if (phoneTaken) {
      throw conflict("حسابی با این شماره موبایل از قبل وجود دارد.");
    }
  }

  // The system owner boots into ADMIN via the ADMIN_EMAILS env list —
  // this is the only self-service path to that role; everyone else gets
  // the user-level account type they picked at registration.
  const role = adminEmails().includes(input.email) ? "ADMIN" : (input.role ?? "USER");

  const user = await prisma.user.create({
    data: {
      name: input.name,
      email: input.email,
      phone: input.phone || null,
      passwordHash: await hashPassword(input.password),
      role,
      status: "ACTIVE",
    },
  });

  await prisma.activityLog.create({
    data: {
      action: role === "ADMIN" ? "ADMIN_BOOTSTRAP" : "REGISTER",
      actorId: user.id,
      targetType: "USER",
      targetId: user.id,
      metadata: { role },
    },
  });

  logger.info("New user registered", { userId: user.id, role });

  return toAuthUser(user);
}

/** Comma-separated owner addresses that bootstrap into ADMIN. */
function adminEmails(): string[] {
  return (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);
}

export async function login(input: LoginInput): Promise<AuthUser> {
  const user = await prisma.user.findUnique({
    where: { email: input.email.toLowerCase() },
  });

  if (!user) {
    // Same message as a wrong password — do not leak account existence.
    throw unauthenticated("ایمیل یا رمز عبور نادرست است.");
  }

  if (user.status === "DISABLED") {
    throw unauthenticated("حساب شما غیرفعال شده است. با پشتیبانی تماس بگیرید.");
  }

  const valid = await verifyPassword(input.password, user.passwordHash);
  if (!valid) {
    throw unauthenticated("ایمیل یا رمز عبور نادرست است.");
  }

  // Accounts pre-dating the ADMIN_EMAILS bootstrap: the listed owner
  // is promoted on their next successful login (audited).
  if (user.role !== "ADMIN" && adminEmails().includes(user.email)) {
    await prisma.user.update({
      where: { id: user.id },
      data: { role: "ADMIN" },
    });
    await prisma.activityLog.create({
      data: {
        action: "ADMIN_BOOTSTRAP",
        actorId: user.id,
        targetType: "USER",
        targetId: user.id,
        metadata: { from: user.role, to: "ADMIN", via: "ADMIN_EMAILS" },
      },
    });
    logger.warn("System admin promoted via ADMIN_EMAILS", { userId: user.id });
    return toAuthUser({ ...user, role: "ADMIN" });
  }

  return toAuthUser(user);
}

export async function getProfile(userId: string): Promise<AuthUser | null> {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  return user ? toAuthUser(user) : null;
}

export async function updateProfile(
  userId: string,
  input: ProfileInput,
): Promise<AuthUser> {
  if (input.phone) {
    const phoneTaken = await prisma.user.findFirst({
      where: { phone: input.phone, NOT: { id: userId } },
      select: { id: true },
    });
    if (phoneTaken) {
      throw conflict("این شماره موبایل در حساب دیگری ثبت شده است.");
    }
  }

  const user = await prisma.user.update({
    where: { id: userId },
    data: {
      name: input.name,
      phone: input.phone || null,
      bio: input.bio || null,
    },
  });

  return toAuthUser(user);
}

export async function changePassword(
  userId: string,
  input: ChangePasswordInput,
): Promise<void> {
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    select: { id: true, passwordHash: true },
  });

  const valid = await verifyPassword(input.currentPassword, user.passwordHash);
  if (!valid) {
    throw unauthenticated("رمز عبور فعلی نادرست است.");
  }

  await prisma.$transaction([
    prisma.user.update({
      where: { id: userId },
      data: { passwordHash: await hashPassword(input.newPassword) },
    }),
    // Revoke all sessions so other devices must log in again.
    prisma.session.deleteMany({ where: { userId } }),
  ]);

  logger.info("Password changed", { userId });
}

export async function requestPasswordReset(
  input: ForgotPasswordInput,
): Promise<{ resetUrl: string } | null> {
  const user = await prisma.user.findUnique({
    where: { email: input.email.toLowerCase() },
  });
  if (!user) return null; // Do not leak account existence.

  await prisma.passwordResetToken.deleteMany({ where: { userId: user.id } });

  const token = crypto.randomUUID();
  const tokenHash = await hashPassword(token);
  const expiresAt = new Date(Date.now() + 30 * 60 * 1000); // 30 minutes

  await prisma.passwordResetToken.create({
    data: { tokenHash, userId: user.id, expiresAt },
  });

  // In production this would send an email with
  // `${appUrl}/reset-password?token=${token}`. For local
  // development we hand the URL back to the API caller so
  // the flow can be tested without an SMTP server.
  logger.info("Password reset token created", { userId: user.id });
  const appUrl = (process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000").replace(/\/$/, "");
  return { resetUrl: `${appUrl}/reset-password?token=${token}` };
}

/**
 * Consume a reset link and set the new password.
 *
 * @returns the id of the account whose password was reset, so the route
 *   can drop the caller's cookie when it belongs to that account.
 */
export async function resetPassword(
  input: ResetPasswordInput,
): Promise<string> {
  const candidates = await prisma.passwordResetToken.findMany({
    where: { expiresAt: { gt: new Date() }, usedAt: null },
    include: { user: true },
  });

  let match: { id: string; userId: string } | null = null;
  for (const candidate of candidates) {
    const valid = await verifyPassword(input.token, candidate.tokenHash);
    if (valid) {
      match = candidate;
      break;
    }
  }

  if (!match) {
    throw notFound("لینک بازیابی رمز نامعتبر یا منقضی شده است.");
  }

  await prisma.$transaction([
    prisma.user.update({
      where: { id: match.userId },
      data: { passwordHash: await hashPassword(input.password) },
    }),
    prisma.passwordResetToken.update({
      where: { id: match.id },
      data: { usedAt: new Date() },
    }),
    prisma.session.deleteMany({ where: { userId: match.userId } }),
  ]);

  logger.info("Password reset completed", { userId: match.userId });

  return match.userId;
}

/** Map a Prisma user row to the session-safe AuthUser shape. */
export function toAuthUser(user: {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  role: Role;
  status: "ACTIVE" | "PENDING" | "DISABLED";
  avatarUrl: string | null;
  agentProfile?: { id: string } | null;
}): AuthUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    role: user.role,
    status: user.status,
    avatarUrl: user.avatarUrl,
    agentProfileId: user.agentProfile?.id ?? null,
  };
}
