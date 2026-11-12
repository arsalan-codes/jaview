import { labelOf, PROPERTY_TYPES, TRANSACTION_TYPES } from "@/config/catalog";
import {
  formatArea,
  formatListingPrice,
  formatNumber,
  toPersianDigits,
} from "@/lib/format";

/**
 * The share message template — one source of truth for the text that
 * lands in Telegram, WhatsApp, SMS (and the clipboard / native sheet).
 *
 * It mirrors what the listing page renders (transaction-aware price
 * lines, merged amenity labels) so a buyer reading the message sees
 * the same facts as the page: nothing fabricated, nothing stale.
 * Pure string building so it is unit-testable without a DOM.
 */

/** Structural subset of the listing detail the template needs. */
export type ShareListing = {
  title: string;
  transactionType: string;
  propertyType: string;
  price: string | number | null;
  rent?: string | number | null;
  deposit?: string | number | null;
  area: number;
  bedrooms: number | null;
  bathrooms?: number | null;
  parking?: number | null;
  yearBuilt?: number | null;
  hasElevator: boolean;
  hasStorage: boolean;
  hasBalcony: boolean;
  hasPool: boolean;
  isFurnished: boolean;
  amenities: Array<{ name: string }>;
  province: string | null;
  city: string | null;
  district: string | null;
  neighborhood: string | null;
  agent: {
    name: string;
    officeName: string | null;
    phone: string | null;
  } | null;
};

/** Same merge rule as the detail page: boolean flags first, then table
    amenities, with duplicates removed so nothing renders twice (§4.3). */
export function shareAmenityLabels(listing: ShareListing): string[] {
  const flagLabels = [
    ...(listing.hasElevator ? ["آسانسور"] : []),
    ...(listing.hasStorage ? ["انباری"] : []),
    ...(listing.hasBalcony ? ["بالکن"] : []),
    ...(listing.hasPool ? ["استخر"] : []),
    ...(listing.isFurnished ? ["مبله"] : []),
  ];
  return [
    ...flagLabels,
    ...listing.amenities
      .map((amenity) => amenity.name)
      .filter((name) => !flagLabels.includes(name)),
  ];
}

const DIVIDER = "━━━━━━━━━━━━━━━━";

/** Spec chips joined into one compact line — only the present ones. */
function specLine(listing: ShareListing): string {
  const parts = [
    formatArea(listing.area),
    listing.bedrooms ? `${toPersianDigits(formatNumber(listing.bedrooms))} خواب` : null,
    listing.bathrooms
      ? `${toPersianDigits(formatNumber(listing.bathrooms))} سرویس`
      : null,
    listing.parking
      ? `${toPersianDigits(formatNumber(listing.parking))} پارکینگ`
      : null,
    listing.yearBuilt
      ? `ساخت ${toPersianDigits(formatNumber(listing.yearBuilt))}`
      : null,
  ].filter(Boolean);
  return parts.join(" · ");
}

/** Price lines exactly as the page renders them (never a «۰ تومان»).
    formatPrice already appends «تومان»; the template must not repeat it. */
function priceLine(listing: ShareListing): string {
  const lines = formatListingPrice(listing);
  return lines.map((line) => `${line.label}: ${line.value}`).join(" | ");
}

/**
 * The full share message: header with the transaction, location, spec
 * chips, price, amenities, the agent contact and finally the canonical
 * link, framed by divider rules.
 */
export function buildListingShareText(
  listing: ShareListing,
  url: string,
): string {
  const location = [
    listing.city,
    listing.district,
    listing.neighborhood,
  ]
    .filter(Boolean)
    .join("، ");

  const blocks: string[] = [];

  blocks.push(`🏡 ${listing.title}`);
  blocks.push(
    `${labelOf(TRANSACTION_TYPES, listing.transactionType)} · ${labelOf(PROPERTY_TYPES, listing.propertyType)}`,
  );
  blocks.push(DIVIDER);
  blocks.push(`🏷️ ${priceLine(listing)}`);
  if (specLine(listing)) blocks.push(`📐 ${specLine(listing)}`);
  if (location) blocks.push(`📍 ${location}`);

  const amenities = shareAmenityLabels(listing).slice(0, 6);
  if (amenities.length > 0) {
    blocks.push(`✨ ${amenities.join(" · ")}`);
  }

  blocks.push(DIVIDER);
  if (listing.agent) {
    const name = listing.agent.officeName || listing.agent.name;
    const phone = listing.agent.phone
      ? ` · ☎ ${toPersianDigits(listing.agent.phone)}`
      : "";
    blocks.push(`👤 ${name}${phone}`);
  }
  blocks.push(`🔗 ${url}`);
  blocks.push("✅ جاویو — سامانهٔ تخصصی املاک");

  return blocks.filter(Boolean).join("\n");
}
