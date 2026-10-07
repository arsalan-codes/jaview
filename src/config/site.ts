/**
 * Site-wide branding + navigation config (client-safe).
 */

export const site = {
  name: "املاک پلاس پلاس",
  nameEn: "AmlakPlus Plus",
  tagline: "بهترین انتخاب برای آینده شما",
  description:
    "وب‌سایت ملکی برای خرید، فروش و اجاره ملک با آگهی‌های بازبینی‌شده از مشاوران املاک مجرب در سراسر ایران.",
  heroTitle: "خانه رویایی خود را پیدا کنید",
  /** Trailing fragment of `heroTitle` rendered in the accent color. */
  heroTitleAccent: "پیدا کنید",
  heroSubtitle:
    "جست‌وجوی ملک با نقشه، فیلترهای دقیق و آگهی‌های بازبینی‌شده",
  email: "info@amlakplus.ir",
  phone: "021-91000000",
  address: "تهران، خیابان ولیعصر، بالای پارک ساعی",
  social: {
    instagram: "https://instagram.com/amlakplus",
    telegram: "https://t.me/amlakplus",
    twitter: "https://x.com/amlakplus",
    whatsapp: "https://wa.me/989120000000",
  },
} as const;

export const mainNav = [
  { href: "/", label: "صفحه اصلی" },
  { href: "/properties", label: "آگهی‌ها" },
  { href: "/map", label: "نقشه شهر" },
  { href: "/map3d", label: "نقشه سه‌بعدی" },
  { href: "/agents", label: "مشاوران" },
  { href: "/about", label: "درباره ما" },
  { href: "/contact", label: "تماس با ما" },
] as const;

export const dashboardNav = [
  { href: "/dashboard", label: "داشبورد", icon: "home" },
  { href: "/dashboard/properties", label: "آگهی‌های من", icon: "list" },
  { href: "/dashboard/properties/new", label: "افزودن آگهی", icon: "plus" },
  { href: "/dashboard/favorites", label: "علاقه‌مندی‌ها", icon: "heart" },
  { href: "/dashboard/messages", label: "پیام‌ها", icon: "mail" },
  { href: "/dashboard/profile", label: "پروفایل", icon: "user" },
  { href: "/dashboard/settings", label: "تنظیمات", icon: "settings" },
] as const;

export const adminNav = [
  { href: "/admin", label: "داشبورد", icon: "home" },
  { href: "/admin/users", label: "کاربران", icon: "users" },
  { href: "/admin/agents", label: "مشاوران", icon: "agent" },
  { href: "/admin/properties", label: "آگهی‌ها", icon: "list" },
  { href: "/admin/reports", label: "گزارش‌ها", icon: "chart" },
  { href: "/admin/categories", label: "دسته‌بندی‌ها", icon: "tag" },
  { href: "/admin/regions", label: "مناطق", icon: "map" },
  { href: "/admin/messages", label: "پیام‌ها", icon: "mail" },
  { href: "/admin/settings", label: "تنظیمات", icon: "settings" },
] as const;

export function getBaseUrl(): string {
  return process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
}
