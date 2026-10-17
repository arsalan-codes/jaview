/**
 * Role-aware dashboard configuration (client-safe).
 *
 * Account types are chosen at registration (validations/auth.ts) and
 * the whole dashboard adapts to them: the property workflow belongs to
 * sellers/agents, specialists (architect, civil engineer, surveyor)
 * get a 3D-model workspace, and investors get a discovery-oriented
 * space. Navigation, labels and the home page all read from here.
 */
import type { Role } from "@/generated/prisma/enums";

/** Persian label for every account role (sidebar badge, headings). */
export const ROLE_LABELS: Record<Role, string> = {
  ADMIN: "مدیر",
  AGENT: "مشاور املاک",
  USER: "خریدار / فروشنده",
  INVESTOR: "سرمایه‌گذار",
  ARCHITECT: "معمار",
  CIVIL_ENGINEER: "مهندس عمران",
  SURVEYOR: "نقشه‌بردار",
};

export type DashboardNavItem = {
  href: string;
  label: string;
  /** Key into the sidebar/bottom-nav icon maps. */
  icon: "home" | "list" | "plus" | "heart" | "mail" | "box";
};

/** Shared nav fragments. */
const NAV = {
  home: { href: "/dashboard", label: "داشبورد", icon: "home" },
  myListings: {
    href: "/dashboard/properties",
    label: "آگهی‌های من",
    icon: "list",
  },
  newListing: {
    href: "/dashboard/properties/new",
    label: "افزودن آگهی",
    icon: "plus",
  },
  favorites: {
    href: "/dashboard/favorites",
    label: "علاقه‌مندی‌ها",
    icon: "heart",
  },
  messages: { href: "/dashboard/messages", label: "پیام‌ها", icon: "mail" },
  models: {
    href: "/dashboard/models",
    label: "مدل‌های سه‌بعدی",
    icon: "box",
  },
  browse: { href: "/properties", label: "جست‌وجوی ملک", icon: "list" },
} as const;

function propertyWorkflowNav(): DashboardNavItem[] {
  return [NAV.home, NAV.myListings, NAV.newListing, NAV.favorites, NAV.messages];
}

/**
 * Primary dashboard navigation per account role. Roles that cannot
 * create listings (canCreateProperty) never see the property workflow —
 * their space centers on discovery or their professional craft.
 */
export function dashboardNavFor(role: Role): DashboardNavItem[] {
  switch (role) {
    case "ADMIN":
    case "AGENT":
    case "USER":
      // Users may list their own property (buyers become sellers).
      return propertyWorkflowNav();
    case "INVESTOR":
      return [NAV.home, NAV.browse, NAV.favorites, NAV.messages];
    case "ARCHITECT":
    case "CIVIL_ENGINEER":
    case "SURVEYOR":
      return [NAV.home, NAV.models, NAV.favorites, NAV.messages];
  }
}

/** Persian label + tone for each 3D-model lifecycle status. */
export const MODEL_STATUS: Record<
  string,
  { label: string; className: string }
> = {
  uploading: { label: "در حال آپلود", className: "bg-warning/10 text-warning" },
  validating: { label: "در حال بررسی", className: "bg-warning/10 text-warning" },
  ready: { label: "آماده", className: "bg-success/10 text-success" },
  failed: { label: "ناموفق", className: "bg-danger/10 text-danger" },
};

/** Dashboard home personality per role — drives greeting + sections. */
export type DashboardGroup = "agent" | "seller" | "investor" | "specialist";

export function dashboardGroupFor(role: Role): DashboardGroup {
  if (role === "ADMIN" || role === "AGENT") return "agent";
  if (role === "INVESTOR") return "investor";
  if (role === "ARCHITECT" || role === "CIVIL_ENGINEER" || role === "SURVEYOR")
    return "specialist";
  return "seller";
}
