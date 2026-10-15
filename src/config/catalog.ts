import type { PropertyStatus, PropertyType, Role, TransactionType } from "@/generated/prisma/enums";

/**
 * Catalog of domain values with Persian labels (client-safe).
 *
 * This module is the single source of truth for enum labels everywhere —
 * adding a new language later means translating this file, nothing else.
 */

export type Option<T extends string = string> = {
  value: T;
  label: string;
};

export const TRANSACTION_TYPES: Option<TransactionType>[] = [
  { value: "SALE", label: "فروش" },
  { value: "RENT", label: "اجاره" },
  { value: "MORTGAGE", label: "رهن" },
];

export const PROPERTY_TYPES: Option<PropertyType>[] = [
  { value: "APARTMENT", label: "آپارتمان" },
  { value: "VILLA", label: "ویلا" },
  { value: "HOUSE", label: "خانه" },
  { value: "OFFICE", label: "دفتر" },
  { value: "SHOP", label: "مغازه" },
  { value: "LAND", label: "زمین" },
  { value: "COMMERCIAL", label: "تجاری" },
];

export const PROPERTY_STATUSES: Option<PropertyStatus>[] = [
  { value: "DRAFT", label: "پیش‌نویس" },
  { value: "PENDING", label: "در انتظار تأیید" },
  { value: "PUBLISHED", label: "منتشر شده" },
  { value: "REJECTED", label: "رد شده" },
  { value: "ARCHIVED", label: "بایگانی" },
  { value: "SOLD", label: "فروخته شده" },
  { value: "RENTED", label: "اجاره داده شده" },
];

export const ROLES: Option<Role>[] = [
  { value: "ADMIN", label: "مدیر سیستم" },
  { value: "AGENT", label: "مشاور املاک" },
  { value: "INVESTOR", label: "سرمایه‌گذار" },
  { value: "USER", label: "خریدار / فروشنده" },
  { value: "ARCHITECT", label: "معمار" },
  { value: "CIVIL_ENGINEER", label: "مهندس عمران" },
  { value: "SURVEYOR", label: "نقشه‌بردار" },
];

/**
 * Roles a visitor may self-select at registration — system admin is
 * never self-assignable (it is granted by an existing admin or through
 * the ADMIN_EMAILS bootstrap list).
 */
export const ACCOUNT_TYPES = ROLES.filter(
  (role) => role.value !== "ADMIN",
) as Option<Exclude<Role, "ADMIN">>[];

export const ACCOUNT_TYPE_VALUES = ACCOUNT_TYPES.map(
  (option) => option.value,
) as [Role, ...Role[]];

/** All roles, including system admin (admin-management UIs). */
export const ROLE_VALUES = ROLES.map((option) => option.value) as [
  Role,
  ...Role[],
];

/** Activity-log action codes with Persian labels (audit trail). */
export const ACTIVITY_ACTIONS: Option<string>[] = [
  { value: "REGISTER", label: "ثبت‌نام" },
  { value: "LOGIN", label: "ورود به حساب" },
  { value: "LOGOUT", label: "خروج از حساب" },
  { value: "CHANGE_ROLE", label: "تغییر نقش کاربر" },
  { value: "DISABLE_USER", label: "غیرفعال‌سازی کاربر" },
  { value: "ENABLE_USER", label: "فعال‌سازی کاربر" },
  { value: "DELETE_USER", label: "حذف کاربر" },
  { value: "APPROVE_PROPERTY", label: "تأیید آگهی" },
  { value: "REJECT_PROPERTY", label: "رد آگهی" },
  { value: "APPROVE", label: "تأیید" },
  { value: "REJECT", label: "رد" },
  { value: "ARCHIVE", label: "بایگانی" },
  { value: "DELETE", label: "حذف" },
  { value: "PUBLISH", label: "انتشار" },
  { value: "UPDATE_SETTINGS", label: "به‌روزرسانی تنظیمات" },
];

/** Activity-log target types with Persian labels. */
export const TARGET_TYPES: Option<string>[] = [
  { value: "USER", label: "کاربر" },
  { value: "PROPERTY", label: "ملک" },
  { value: "SYSTEM", label: "سیستم" },
];

/** Persian label for an activity-log action code. */
export function activityActionLabel(value: string | null | undefined): string {
  return (
    ACTIVITY_ACTIONS.find((option) => option.value === value)?.label ?? value ?? "—"
  );
}

/** Persian label for an activity-log target type. */
export function targetTypeLabel(value: string | null | undefined): string {
  return (
    TARGET_TYPES.find((option) => option.value === value)?.label ?? value ?? "—"
  );
}

export const USER_STATUSES = [
  { value: "ACTIVE", label: "فعال" },
  { value: "PENDING", label: "در انتظار" },
  { value: "DISABLED", label: "غیرفعال" },
] as const;

export const SORT_OPTIONS = [
  { value: "newest", label: "جدیدترین" },
  { value: "cheapest", label: "ارزان‌ترین" },
  { value: "mostExpensive", label: "گران‌ترین" },
  { value: "largestArea", label: "بیشترین متراژ" },
  { value: "smallestArea", label: "کمترین متراژ" },
  { value: "mostViewed", label: "پربازدیدترین" },
] as const;

export type SortValue = (typeof SORT_OPTIONS)[number]["value"];

export const AREA_OPTIONS = [
  { value: "0-50", label: "تا ۵۰ متر" },
  { value: "50-100", label: "۵۰ تا ۱۰۰ متر" },
  { value: "100-150", label: "۱۰۰ تا ۱۵۰ متر" },
  { value: "150-200", label: "۱۵۰ تا ۲۰۰ متر" },
  { value: "200-300", label: "۲۰۰ تا ۳۰۰ متر" },
  { value: "300-500", label: "۳۰۰ تا ۵۰۰ متر" },
  { value: "500-0", label: "بیش از ۵۰۰ متر" },
];

/** Price buckets in Tomans used by the quick filters. */
export const PRICE_OPTIONS = [
  { value: "0-1000000000", label: "تا ۱ میلیارد تومان" },
  { value: "1000000000-3000000000", label: "۱ تا ۳ میلیارد تومان" },
  { value: "3000000000-7000000000", label: "۳ تا ۷ میلیارد تومان" },
  { value: "7000000000-15000000000", label: "۷ تا ۱۵ میلیارد تومان" },
  { value: "15000000000-0", label: "بیش از ۱۵ میلیارد تومان" },
];

export const ROOM_OPTIONS = [
  { value: "0", label: "بدون اتاق" },
  { value: "1", label: "۱ خواب" },
  { value: "2", label: "۲ خواب" },
  { value: "3", label: "۳ خواب" },
  { value: "4", label: "۴ خواب" },
  { value: "5", label: "۵ خواب و بیشتر" },
] as const;

export function labelOf<T extends string>(
  options: readonly Option<T>[],
  value: string | null | undefined,
): string {
  if (!value) return "—";
  return options.find((option) => option.value === value)?.label ?? value;
}

export function optionLabelOf(
  options: readonly { value: string; label: string }[],
  value: string | null | undefined,
): string {
  if (!value) return "—";
  return options.find((option) => option.value === value)?.label ?? value;
}

/** Transaction badge tone for cards. */
export function transactionBadgeClass(value: TransactionType | string): string {
  switch (value) {
    case "SALE":
      return "bg-success-container text-on-success-container";
    case "RENT":
      return "bg-accent-600 text-white";
    case "MORTGAGE":
      return "bg-primary-600 text-white";
    default:
      return "bg-primary-600 text-white";
  }
}

/** Persian label for a property status. */
export function statusLabel(value: PropertyStatus | string): string {
  return (
    PROPERTY_STATUSES.find((option) => option.value === value)?.label ??
    value
  );
}

/** Badge classes for a property status. */
export function statusClass(value: PropertyStatus | string): string {
  switch (value) {
    case "DRAFT":
      return "bg-primary-container text-primary";
    case "PENDING":
      return "bg-warning-container text-warning";
    case "PUBLISHED":
      return "bg-success-container text-success";
    case "REJECTED":
      return "bg-danger-container text-on-danger-container";
    case "ARCHIVED":
      return "bg-primary-container text-muted";
    case "SOLD":
      return "bg-secondary-container text-on-secondary-container";
    case "RENTED":
      return "bg-secondary-container text-on-secondary-container";
    default:
      return "bg-primary-container text-primary";
  }
}
