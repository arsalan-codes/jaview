import { z } from "zod";
import { ACCOUNT_TYPE_VALUES } from "@/config/catalog";

/**
 * Shared validation schemas (client + server use the same definitions).
 */

export const registerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(3, "نام باید حداقل ۳ حرف باشد.")
    .max(80, "نام حداکثر ۸۰ حرف است."),
  email: z.email({ message: "ایمیل معتبر وارد کنید." }).trim().toLowerCase(),
  phone: z
    .string()
    .trim()
    .regex(/^09\d{9}$/, "شماره موبایل باید با ۰۹ شروع شود و ۱۱ رقم باشد.")
    .optional()
    .or(z.literal("")),
  password: z
    .string()
    .min(8, "رمز عبور باید حداقل ۸ کاراکتر باشد.")
    .max(72, "رمز عبور حداکثر ۷۲ کاراکتر است."),
  /**
   * Self-declared account type (مشاور املاک، سرمایه‌گذار، خریدار/فروشنده،
   * معمار، مهندس عمران، نقشه‌بردار). ADMIN is never self-assignable —
   * the first administrator is promoted by an operator-only CLI; subsequent
   * role changes are made by an active administrator.
   */
  role: z.enum(ACCOUNT_TYPE_VALUES).optional(),
});

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .min(3, "ایمیل یا موبایل را وارد کنید."),
  password: z.string().min(1, "رمز عبور را وارد کنید."),
});

export const forgotPasswordSchema = z.object({
  email: z.email({ message: "ایمیل معتبر وارد کنید." }).trim().toLowerCase(),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(10, "توکن نامعتبر است."),
  password: z
    .string()
    .min(8, "رمز عبور باید حداقل ۸ کاراکتر باشد.")
    .max(72, "رمز عبور حداکثر ۷۲ کاراکتر است."),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "رمز عبور فعلی را وارد کنید."),
  newPassword: z
    .string()
    .min(8, "رمز عبور جدید باید حداقل ۸ کاراکتر باشد.")
    .max(72, "رمز عبور حداکثر ۷۲ کاراکتر است."),
});

export const profileSchema = z.object({
  name: z.string().trim().min(3, "نام باید حداقل ۳ حرف باشد.").max(80, "نام حداکثر ۸۰ حرف است."),
  phone: z
    .string()
    .trim()
    .regex(/^09\d{9}$/, "شماره موبایل نامعتبر است.")
    .optional()
    .or(z.literal("")),
  bio: z
    .string()
    .trim()
    .max(500, "معرفی حداکثر ۵۰۰ حرف است.")
    .optional()
    .or(z.literal("")),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
export type ProfileInput = z.infer<typeof profileSchema>;
