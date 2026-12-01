import { describe, expect, it } from "vitest";

import {
  formatArea,
  formatJalaliDate,
  formatListingPrice,
  formatListingPriceSummary,
  formatNumber,
  formatPrice,
  formatRelativeTime,
  tomanToRialString,
  getTehranGreeting,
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

describe("tomanToRialString", () => {
  it("converts whole Toman amounts to Rials without precision loss", () => {
    expect(tomanToRialString("1250000000")).toBe("12500000000");
    expect(tomanToRialString(1850000000)).toBe("18500000000");
    expect(tomanToRialString("999999999999999")).toBe("9999999999999990");
  });

  it("accepts Decimal strings with a zero fractional part", () => {
    expect(tomanToRialString("1200.0")).toBe("12000");
  });

  it("rejects missing or non-integer money values", () => {
    expect(tomanToRialString(null)).toBeUndefined();
    expect(tomanToRialString("")).toBeUndefined();
    expect(tomanToRialString("12.5")).toBeUndefined();
    expect(tomanToRialString("not-money")).toBeUndefined();
  });
});

describe("formatPrice", () => {
  it("formats with Persian digits, grouping and currency", () => {
    expect(formatPrice(1850000000)).toBe("۱٬۸۵۰٬۰۰۰٬۰۰۰ تومان");
  });

  it("handles string input", () => {
    expect(formatPrice("5000000")).toBe("۵٬۰۰۰٬۰۰۰ تومان");
  });

  it("returns em dash for nullish values", () => {
    expect(formatPrice(null)).toBe("—");
    expect(formatPrice(undefined)).toBe("—");
    expect(formatPrice("")).toBe("—");
  });

  it("can omit the currency suffix", () => {
    expect(formatPrice(1000, { currency: false })).toBe("۱٬۰۰۰");
  });
});

describe("formatNumber", () => {
  it("rounds and converts", () => {
    expect(formatNumber(42.6)).toBe("۴۳");
  });

  it("supports grouping", () => {
    expect(formatNumber(12500, { grouping: true })).toBe("۱۲٬۵۰۰");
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

describe("formatListingPrice", () => {
  it("shows a single price line for sales", () => {
    expect(
      formatListingPrice({ transactionType: "SALE", price: 1850000000 }),
    ).toEqual([{ label: "قیمت", value: "۱٬۸۵۰٬۰۰۰٬۰۰۰ تومان" }]);
  });

  it("shows deposit + rent for rentals and never a bare zero price", () => {
    expect(
      formatListingPrice({
        transactionType: "RENT",
        price: 0,
        deposit: 50000000,
        rent: 3500000,
      }),
    ).toEqual([
      { label: "ودیعه", value: "۵۰٬۰۰۰٬۰۰۰ تومان" },
      { label: "اجارهٔ ماهانه", value: "۳٬۵۰۰٬۰۰۰ تومان" },
    ]);
  });

  it("labels the deposit as رهن for mortgage deals", () => {
    expect(
      formatListingPrice({
        transactionType: "MORTGAGE",
        price: 0,
        deposit: 2000000000,
      }),
    ).toEqual([{ label: "رهن", value: "۲٬۰۰۰٬۰۰۰٬۰۰۰ تومان" }]);
  });

  it("falls back to a dash when nothing is set", () => {
    expect(
      formatListingPrice({ transactionType: "RENT", price: 0 }),
    ).toEqual([{ label: "قیمت", value: "—" }]);
  });

  it("never renders a zero sale price (BUG-01)", () => {
    expect(
      formatListingPrice({ transactionType: "SALE", price: 0 }),
    ).toEqual([{ label: "قیمت", value: "—" }]);
  });
});

describe("formatListingPriceSummary", () => {
  it("returns the plain price for sales", () => {
    expect(
      formatListingPriceSummary({ transactionType: "SALE", price: 1850000000 }),
    ).toBe("۱٬۸۵۰٬۰۰۰٬۰۰۰ تومان");
  });

  it("returns a dash instead of a zero price for corrupt sale rows", () => {
    expect(
      formatListingPriceSummary({ transactionType: "SALE", price: 0 }),
    ).toBe("—");
  });

  it("joins deposit and rent for rentals", () => {
    expect(
      formatListingPriceSummary({
        transactionType: "RENT",
        price: 0,
        deposit: 2500000000,
        rent: 45000000,
      }),
    ).toBe("ودیعه ۲٬۵۰۰٬۰۰۰٬۰۰۰ تومان / اجارهٔ ماهانه ۴۵٬۰۰۰٬۰۰۰ تومان");
  });

  it("labels mortgage deposits as رهن", () => {
    expect(
      formatListingPriceSummary({
        transactionType: "MORTGAGE",
        price: 0,
        deposit: 25000000000,
      }),
    ).toBe("رهن ۲۵٬۰۰۰٬۰۰۰٬۰۰۰ تومان");
  });
});

describe("getTehranGreeting", () => {
  it("greets by the Tehran hour", () => {
    // 09:30 UTC+3:30 -> 06:00 Tehran -> morning
    const morning = new Date("2026-10-12T06:00:00+03:30");
    expect(getTehranGreeting(morning)).toBe("صبح بخیر");
    const night = new Date("2026-10-12T21:30:00+03:30");
    expect(getTehranGreeting(night)).toBe("شب بخیر");
  });
});
