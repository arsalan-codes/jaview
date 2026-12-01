import { describe, expect, it } from "vitest";

import { agentProfileSchema } from "@/validations/agent";

describe("agentProfileSchema", () => {
  it("trims and accepts a complete agent profile with an HTTPS website", () => {
    const result = agentProfileSchema.parse({
      officeName: "  دفتر املاک آفتاب  ",
      officeAddress: "  خیابان اصلی  ",
      licenseNumber: "  ۱۲۳۴۵  ",
      whatsapp: "  09120000000  ",
      website: "  https://example.com  ",
      bio: "  مشاور خرید و فروش مسکن  ",
    });

    expect(result).toEqual({
      officeName: "دفتر املاک آفتاب",
      officeAddress: "خیابان اصلی",
      licenseNumber: "۱۲۳۴۵",
      whatsapp: "09120000000",
      website: "https://example.com",
      bio: "مشاور خرید و فروش مسکن",
    });
  });

  it("defaults optional profile fields to empty strings", () => {
    expect(agentProfileSchema.parse({})).toEqual({
      officeName: "",
      officeAddress: "",
      licenseNumber: "",
      whatsapp: "",
      website: "",
      bio: "",
    });
  });

  it("rejects non-HTTPS websites", () => {
    expect(agentProfileSchema.safeParse({
      website: "http://example.com",
    }).success).toBe(false);
    expect(agentProfileSchema.safeParse({
      website: "javascript:alert(1)",
    }).success).toBe(false);
  });

  it("enforces field length limits", () => {
    expect(agentProfileSchema.safeParse({
      licenseNumber: "x".repeat(101),
    }).success).toBe(false);
    expect(agentProfileSchema.safeParse({
      bio: "x".repeat(2001),
    }).success).toBe(false);
  });
});
