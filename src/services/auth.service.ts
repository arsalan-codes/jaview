import { createHash, randomUUID } from "node:crypto";

import { hashPassword, verifyPassword } from "@/lib/auth";
import { sendTransactionalEmail } from "@/lib/email";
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

  // Public registration must never grant ADMIN. First-admin promotion is
  // an operator-only task after the account owner's identity is verified.
  const role = input.role ?? "USER";

  const user = await prisma.user.create({
    data: {
      name: input.name,
      email: input.email,
      phone: input.phone || null,
      passwordHash: await hashPassword(input.password),
      role,
      status: "ACTIVE",
      ...(role === "AGENT" ? { agentProfile: { create: {} } } : {}),
    },
    include: { agentProfile: { select: { id: true } } },
  });

  await prisma.activityLog.create({
    data: {
      action: "REGISTER",
      actorId: user.id,
      targetType: "USER",
      targetId: user.id,
      metadata: { role },
    },
  });

  logger.info("New user registered", { userId: user.id, role });

  return toAuthUser(user);
}

export async function login(input: LoginInput): Promise<AuthUser> {
  const user = await prisma.user.findUnique({
    where: { email: input.email.toLowerCase() },
    include: { agentProfile: { select: { id: true } } },
  });

  if (!user) {
    // Same message as a wrong password — do not leak account existence.
    throw unauthenticated("ایمیل یا رمز عبور نادرست است.");
  }

  if (user.status !== "ACTIVE") {
    throw unauthenticated(
      user.status === "PENDING"
        ? "حساب شما هنوز توسط مدیر سامانه تأیید نشده است."
        : "حساب شما غیرفعال شده است. با پشتیبانی تماس بگیرید.",
    );
  }

  const valid = await verifyPassword(input.password, user.passwordHash);
  if (!valid) {
    throw unauthenticated("ایمیل یا رمز عبور نادرست است.");
  }


  return toAuthUser(user);
}

export async function getProfile(userId: string): Promise<AuthUser | null> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: { agentProfile: { select: { id: true } } },
  });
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
    include: { agentProfile: { select: { id: true } } },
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

  const token = randomUUID();
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const expiresAt = new Date(Date.now() + 30 * 60 * 1000); // 30 minutes

  await prisma.passwordResetToken.create({
    data: { tokenHash, userId: user.id, expiresAt },
  });

  const appUrl = (process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000").replace(/\/$/, "");
  const resetUrl = `${appUrl}/reset-password?token=${encodeURIComponent(token)}`;
  const tokenRecord = await prisma.passwordResetToken.findFirst({
    where: { tokenHash },
    select: { id: true },
  });
  if (!tokenRecord) throw new Error("Password reset token record was not created.");

  if (!process.env.RESEND_API_KEY || !process.env.MAIL_FROM) {
    await prisma.passwordResetToken.delete({ where: { id: tokenRecord.id } });
    if (process.env.NODE_ENV === "production") {
      logger.error("Password reset email is not configured", { userId: user.id });
      return null;
    }
    // Local development remains testable without a mail provider.
    logger.warn("Password reset email provider is not configured; exposing dev URL", { userId: user.id });
    return { resetUrl };
  }

  try {
    await sendTransactionalEmail({
      to: user.email,
      subject: "بازیابی رمز عبور جاویو",
      text: `برای انتخاب رمز جدید، این لینک را باز کنید (اعتبار: ۳۰ دقیقه):\n${resetUrl}\n\nاگر این درخواست را انجام نداده‌اید، این پیام را نادیده بگیرید.`,
      html: `<div dir="rtl" style="font-family:Tahoma,Arial,sans-serif;line-height:1.9"><h2>بازیابی رمز عبور</h2><p>برای انتخاب رمز جدید، روی پیوند زیر بزنید. این پیوند تا ۳۰ دقیقه معتبر است.</p><p><a href="${resetUrl.replace(/&/g, "&amp;")}" style="display:inline-block;padding:10px 18px;background:#2563eb;color:#fff;text-decoration:none;border-radius:8px">تغییر رمز عبور</a></p><p>اگر این درخواست را انجام نداده‌اید، این پیام را نادیده بگیرید.</p></div>`,
    });
  } catch (error) {
    await prisma.passwordResetToken.delete({ where: { id: tokenRecord.id } }).catch(() => undefined);
    logger.error("Password reset email delivery failed", {
      userId: user.id,
      error: error instanceof Error ? error.message : "unknown",
    });
    return null;
  }

  logger.info("Password reset email delivered", { userId: user.id });
  return process.env.NODE_ENV !== "production" ? { resetUrl } : null;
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
  const tokenHash = createHash("sha256").update(input.token).digest("hex");
  const match = await prisma.passwordResetToken.findFirst({
    where: {
      tokenHash,
      expiresAt: { gt: new Date() },
      usedAt: null,
    },
    select: { id: true, userId: true },
  });

  if (!match) throw notFound("لینک بازیابی رمز نامعتبر یا منقضی شده است.");

  const now = new Date();
  await prisma.$transaction(async (tx) => {
    // Consume with a conditional update so two concurrent requests cannot
    // both use the same one-time reset link.
    const consumed = await tx.passwordResetToken.updateMany({
      where: { id: match.id, usedAt: null, expiresAt: { gt: now } },
      data: { usedAt: now },
    });
    if (consumed.count !== 1) {
      throw notFound("لینک بازیابی رمز نامعتبر یا منقضی شده است.");
    }

    await tx.user.update({
      where: { id: match.userId },
      data: { passwordHash: await hashPassword(input.password) },
    });
    await tx.session.deleteMany({ where: { userId: match.userId } });
  });

  logger.info("Password reset completed", { userId: match.userId });

  return match.userId;
}

/** Map a Prisma user row to the session-safe AuthUser shape. */
function toAuthUser(user: {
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
    agentProfileId: user.role === "AGENT" ? user.agentProfile?.id ?? null : null,
  };
}
