import { describe, expect, it } from "vitest";

import {
  formatArea,
  formatJalaliDate,
  formatNumber,
  formatPrice,
  formatRelativeTime,
  toEnglishDigits,
  toPersianDigits,
} from "@/lib/format";

describe("toPersianDigits", () => {
  it("converts ASCII digits to Persian", () => {
    expect(toPersianDigits("1234567890")).toBe("۱۲۳۴۵۶۷۸۹۰");
  });

  it("passes through non-digits", () => {
    expect(toPersianDigits("abc 123")).toBe("abc ۱۲۳");
  });
});

describe("toEnglishDigits", () => {
  it("round-trips Persian digits", () => {
    expect(toEnglishDigits("۱۲۳")).toBe("123");
  });
});

describe("formatPrice", () => {
  it("formats with Persian digits, grouping and currency", () => {
    expect(formatPrice(1850000000)).toBe("۱،۸۵۰،۰۰۰،۰۰۰ تومان");
  });

  it("handles string input", () => {
    expect(formatPrice("5000000")).toBe("۵،۰۰۰،۰۰۰ تومان");
  });

  it("returns em dash for nullish values", () => {
    expect(formatPrice(null)).toBe("—");
    expect(formatPrice(undefined)).toBe("—");
    expect(formatPrice("")).toBe("—");
  });

  it("can omit the currency suffix", () => {
    expect(formatPrice(1000, { currency: false })).toBe("۱،۰۰۰");
  });
});

describe("formatNumber", () => {
  it("rounds and converts", () => {
    expect(formatNumber(42.6)).toBe("۴۳");
  });

  it("supports grouping", () => {
    expect(formatNumber(12500, { grouping: true })).toBe("۱۲،۵۰۰");
  });
});

describe("formatArea", () => {
  it("formats integer areas", () => {
    expect(formatArea(85)).toBe("۸۵ متر");
  });

  it("formats fractional areas with Persian decimal", () => {
    expect(formatArea(85.5)).toBe("۸۵٫۵ متر");
  });
});

describe("formatJalaliDate", () => {
  it("renders a Persian date", () => {
    // 2025-10-04 -> 12 Mehr 1404
    expect(formatJalaliDate(new Date("2025-10-04T12:00:00Z"))).toBe(
      "۱۲ مهر ۱۴۰۴",
    );
  });

  it("handles invalid input", () => {
    expect(formatJalaliDate("not-a-date")).toBe("—");
  });
});

describe("formatRelativeTime", () => {
  it("renders relative phrasing", () => {
    const fiveMinAgo = new Date(Date.now() - 5 * 60 * 1000);
    expect(formatRelativeTime(fiveMinAgo)).toBe("۵ دقیقه پیش");
  });
});
