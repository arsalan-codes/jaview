import { describe, expect, it } from "vitest";

import {
  buildListingShareText,
  shareAmenityLabels,
  type ShareListing,
} from "@/lib/share-template";

const BASE: ShareListing = {
  title: "آپارتمان ۹۵ متری شهرک",
  transactionType: "SALE",
  propertyType: "APARTMENT",
  price: "6100000000",
  rent: null,
  deposit: null,
  area: 95,
  bedrooms: 2,
  bathrooms: 1,
  parking: 1,
  yearBuilt: 1402,
  hasElevator: true,
  hasStorage: false,
  hasBalcony: true,
  hasPool: false,
  isFurnished: false,
  amenities: [{ name: "آسانسور" }, { name: "انباری" }],
  province: "استان آذربایجان غربی",
  city: "سلماس",
  district: "شهرک",
  neighborhood: null,
  agent: {
    name: "سارا محمدی",
    officeName: "املاک مانا",
    phone: "09123456789",
  },
};

const URL = "https://jaview.vercel.app/properties/test";

describe("buildListingShareText", () => {
  it("frames a sale listing with title, price and the canonical URL", () => {
    const text = buildListingShareText(BASE, URL);
    expect(text).toContain("🏡 آپارتمان ۹۵ متری شهرک");
    expect(text).toContain("قیمت: ۶٬۱۰۰٬۰۰۰٬۰۰۰ تومان");
    expect(text).toContain(`🔗 ${URL}`);
    expect(text).toContain("جاویو");  });

  it("never advertises a zero or absent sale price as «۰ تومان»", () => {
    const text = buildListingShareText({ ...BASE, price: "0" }, URL);
    expect(text).not.toContain("۰ تومان");
    expect(text).toContain("قیمت: —");
  });

  it("renders rent listings as deposit + monthly rent, never a sale price", () => {
    const rent: ShareListing = {
      ...BASE,
      transactionType: "RENT",
      price: "0",
      deposit: "13920000000",
      rent: "139200000",
    };
    const text = buildListingShareText(rent, URL);
    expect(text).toContain("ودیعه: ۱۳٬۹۲۰٬۰۰۰٬۰۰۰ تومان");
    expect(text).toContain("اجارهٔ ماهانه: ۱۳۹٬۲۰۰٬۰۰۰ تومان");
    expect(text).not.toContain("قیمت: ۶٬۱۰۰٬۰۰۰٬۰۰۰");
  });

  it("labels mortgage deposits as «رهن»", () => {
    const mortgage: ShareListing = {
      ...BASE,
      transactionType: "MORTGAGE",
      price: "0",
      deposit: "500000000",
      rent: "0",
    };
    const text = buildListingShareText(mortgage, URL);
    expect(text).toContain("رهن: ۵۰۰٬۰۰۰٬۰۰۰ تومان");
    expect(text).not.toContain("ودیعه");
  });

  it("joins the location chain and spec chips", () => {
    const text = buildListingShareText(BASE, URL);
    expect(text).toContain("📍 سلماس، شهرک");
    expect(text).toContain("۹۵ متر");
    expect(text).toContain("۲ خواب");
    expect(text).toContain("ساخت ۱۴۰۲");
  });

  it("includes the agent contact line when an agent exists", () => {
    const text = buildListingShareText(BASE, URL);
    expect(text).toContain("👤 املاک مانا");
    expect(text).toContain("۰۹۱۲۳۴۵۶۷۸۹");
  });

  it("omits the agent line entirely without an agent", () => {
    const text = buildListingShareText({ ...BASE, agent: null }, URL);
    expect(text).not.toContain("👤");
    expect(text).toContain(`🔗 ${URL}`);
  });

  it("caps amenities at six in the message", () => {
    const listing: ShareListing = {
      ...BASE,
      amenities: Array.from({ length: 9 }, (_, index) => ({
        name: `امکان ${index + 1}`,
      })),
    };
    const text = buildListingShareText(listing, URL);
    const amenityLine = text.split("\n").find((line) => line.startsWith("✨"));
    expect(amenityLine?.split(" · ").length).toBeLessThanOrEqual(6);
  });
});

describe("shareAmenityLabels", () => {
  it("merges boolean flags first and dedupes table amenities", () => {
    const labels = shareAmenityLabels(BASE);
    // آسانسور is both a flag and a table amenity — it must appear once.
    expect(labels.filter((label) => label === "آسانسور")).toHaveLength(1);
    expect(labels[0]).toBe("آسانسور");
    expect(labels).toContain("انباری"); // from the table, not the flags
    expect(labels).toContain("بالکن");
  });
});
