import { describe, expect, it } from "vitest";

import { buildSlug, slugSuffix, transliterate } from "@/lib/slug";

describe("transliterate", () => {
  it("transliterates Persian characters to Latin", () => {
    expect(transliterate("ویلا")).toBe("vyla");
  });

  it("keeps latin and digits, lowercases", () => {
    expect(transliterate("Villa 204")).toBe("villa-204");
  });

  it("collapses repeated separators and trims", () => {
    expect(transliterate("  خانه --  بزرگ  ")).toBe("khanh-bzrg");
  });
});

describe("buildSlug", () => {
  it("appends a short id suffix", () => {
    const slug = buildSlug("آپارتمان تهران");
    expect(slug).toMatch(/^[a-z0-9-]+-[a-z0-9]{6}$/);
  });

  it("falls back to a default body when transliteration is empty", () => {
    expect(buildSlug("!!!")).toMatch(/^listing-[a-z0-9]{6}$/);
  });
});

describe("slugSuffix", () => {
  it("extracts the trailing id", () => {
    expect(slugSuffix("villa-kordan-a1b2c3")).toBe("a1b2c3");
  });

  it("returns null for non-id suffixes", () => {
    expect(slugSuffix("villa-kordan-Tehran")).toBeNull();
  });
});
