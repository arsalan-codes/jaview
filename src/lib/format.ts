import { toJalaali } from "jalaali-js";

/**
 * Persian-aware formatting helpers.
 *
 * All user-facing numbers/dates in the app go through these functions so the
 * output is consistent (Persian digits, Jalali dates, 3-digit grouping).
 */

const PERSIAN_DIGITS = ["۰", "۱", "۲", "۳", "۴", "۵", "۶", "۷", "۸", "۹"];

export function toPersianDigits(value: string | number): string {
  return String(value).replace(/[0-9]/g, (d) => PERSIAN_DIGITS[Number(d)]);
}

export function toEnglishDigits(value: string): string {
  return value
    .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
}

/** Group an integer string by 3 digits: "12500000000" -> "12٬500٬000٬000"
 *  (the Persian thousands separator U+066C, not the comma). */
function groupDigits(plain: string): string {
  return plain.replace(/\B(?=(\d{3})+(?!\d))/g, "٬");
}

/**
 * Property amounts are stored as whole Tomans. Convert that exact integer
 * to Rials for ISO-4217/Schema.org output without passing through Number
 * (which would lose precision for large prices).
 */
export function tomanToRialString(
  amount: string | number | null | undefined,
): string | undefined {
  if (amount === null || amount === undefined || amount === "") return undefined;
  const plain = String(amount).trim();
  const match = /^(\d+)(?:\.0+)?$/.exec(plain);
  if (!match) return undefined;
  try {
    return (BigInt(match[1]) * 10n).toString();
  } catch {
    return undefined;
  }
}

/** Format a money amount in Tomans with Persian digits. */
export function formatPrice(
  amount: string | number | null | undefined,
  options?: { currency?: boolean },
): string {
  const { currency = true } = options ?? {};
  if (amount === null || amount === undefined || amount === "") return "—";
  const numeric = typeof amount === "number" ? amount : Number(amount);
  if (!Number.isFinite(numeric)) return "—";
  const plain = Math.round(numeric).toString();
  const grouped = groupDigits(plain);
  const withPersian = toPersianDigits(grouped);
  return currency ? `${withPersian} تومان` : withPersian;
}

/** Format a plain number with Persian digits: 350 -> "۳۵۰" */
export function formatNumber(
  value: number | string | null | undefined,
  options?: { grouping?: boolean },
): string {
  const { grouping = false } = options ?? {};
  if (value === null || value === undefined || value === "") return "—";
  const numeric = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(numeric)) return "—";
  const plain = Math.round(numeric).toString();
  return toPersianDigits(grouping ? groupDigits(plain) : plain);
}

/** "۳۵۰ متر" */
export function formatArea(area: number | null | undefined): string {
  if (area === null || area === undefined) return "—";
  const rounded = Math.round(area * 10) / 10;
  if (Number.isInteger(rounded)) return `${toPersianDigits(rounded)} متر`;
  return `${toPersianDigits(rounded.toString().replace(".", "٫"))} متر`;
}

/** "۱۲٫۴ مگابایت" — used by the model-upload progress UI. */
export function formatFileSize(bytes: number | null | undefined): string {
  if (bytes === null || bytes === undefined || !Number.isFinite(bytes)) {
    return "—";
  }
  const scaled = (value: number): string => {
    const rounded = Math.round(value * 10) / 10;
    return Number.isInteger(rounded)
      ? String(rounded)
      : rounded.toFixed(1).replace(".", "٫");
  };
  if (bytes < 1024) return `${toPersianDigits(Math.round(bytes))} بایت`;
  const kilobytes = bytes / 1024;
  if (kilobytes < 1024) return `${toPersianDigits(scaled(kilobytes))} کیلوبایت`;
  return `${toPersianDigits(scaled(kilobytes / 1024))} مگابایت`;
}

const JALALI_MONTHS = [
  "فروردین",
  "اردیبهشت",
  "خرداد",
  "تیر",
  "مرداد",
  "شهریور",
  "مهر",
  "آبان",
  "آذر",
  "دی",
  "بهمن",
  "اسفند",
];

/** "۱۴۰۵" — the Jalali year alone (footer copyright). */
export function formatJalaliYear(date: Date = new Date()): string {
  const { jy } = toJalaali(...tehranDateParts(date));
  return toPersianDigits(jy);
}

/**
 * Gregorian Y/M/D components of an instant, pinned to Asia/Tehran.
 *
 * The site's canonical time is Iranian local time; formatting with the
 * runtime's *own* timezone instead makes server and browser disagree
 * near day boundaries (Vercel runs UTC, users run +03:30) — the server
 * HTML and the first client render then differ and React aborts
 * hydration with error #418. Pinning both sides to Tehran keeps every
 * rendered date identical regardless of where the code runs.
 */
const TEHRAN_YMD = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Tehran",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const TEHRAN_HM = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Tehran",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

function tehranDateParts(date: Date): [number, number, number] {
  const [year, month, day] = TEHRAN_YMD.format(date).split("-").map(Number);
  return [year, month, day];
}

function tehranTimeParts(date: Date): [string, string] {
  const [hour, minute] = TEHRAN_HM.format(date).split(":");
  return [hour, minute];
}

/** "۱۲ مهر ۱۴۰۴" */
export function formatJalaliDate(
  date: Date | string | null | undefined,
): string {
  if (!date) return "—";
  const d = typeof date === "string" ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) return "—";
  const { jy, jm, jd } = toJalaali(...tehranDateParts(d));
  return `${toPersianDigits(jd)} ${JALALI_MONTHS[jm - 1]} ${toPersianDigits(jy)}`;
}

/** "۱۴۰۴/۰۷/۱۲" */
export function formatJalaliShort(
  date: Date | string | null | undefined,
): string {
  if (!date) return "—";
  const d = typeof date === "string" ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) return "—";
  const [gy, gm, gd] = tehranDateParts(d);
  const { jy, jm, jd } = toJalaali(gy, gm, gd);
  const mm = String(jm).padStart(2, "0");
  const dd = String(jd).padStart(2, "0");
  return toPersianDigits(`${jy}/${mm}/${dd}`);
}

/** "۱۲ مهر ۱۴۰۴، ساعت ۱۴:۳۰" */
export function formatJalaliDateTime(
  date: Date | string | null | undefined,
): string {
  if (!date) return "—";
  const d = typeof date === "string" ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) return "—";
  const [hh, mm] = tehranTimeParts(d);
  return `${formatJalaliDate(d)}، ساعت ${toPersianDigits(`${hh}:${mm}`)}`;
}

/** "۳ روز پیش" / "چند لحظه پیش" */
export function formatRelativeTime(
  date: Date | string | null | undefined,
): string {
  if (!date) return "—";
  const d = typeof date === "string" ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) return "—";

  const seconds = Math.floor((Date.now() - d.getTime()) / 1000);
  if (seconds < 60) return "چند لحظه پیش";

  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${toPersianDigits(minutes)} دقیقه پیش`;

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${toPersianDigits(hours)} ساعت پیش`;

  const days = Math.floor(hours / 24);
  if (days < 31) return `${toPersianDigits(days)} روز پیش`;

  return formatJalaliDate(d);
}

/** Time-aware greeting in the Tehran timezone: «صبح بخیر» … «شب بخیر». */
export function getTehranGreeting(date: Date = new Date()): string {
  const hour = Number(
    new Intl.DateTimeFormat("en", {
      hour: "numeric",
      hour12: false,
      timeZone: "Asia/Tehran",
    }).format(date),
  );
  if (hour < 5) return "نیمه‌شب بخیر";
  if (hour < 12) return "صبح بخیر";
  if (hour < 17) return "ظهر بخیر";
  if (hour < 20) return "عصر بخیر";
  return "شب بخیر";
}

type ListingPriceLine = { label: string; value: string };

/**
 * One or two price lines for a listing row: the sale price, or
 * deposit + monthly rent for rentals (a bare «۰ تومان» price line
 * is never shown — it reads as a bug on rental cards).
 */
export function formatListingPrice(input: {
  transactionType: string;
  price: string | number | null | undefined;
  rent?: string | number | null;
  deposit?: string | number | null;
}): ListingPriceLine[] {
  const { transactionType, price, rent, deposit } = input;
  if (transactionType === "SALE") {
    // A zero sale price is corrupt data — a dash reads better than a
    // bogus «۰ تومان» line (no zero prices are ever rendered).
    return [
      { label: "قیمت", value: Number(price) > 0 ? formatPrice(price) : "—" },
    ];
  }
  const lines: ListingPriceLine[] = [];
  if (deposit !== null && deposit !== undefined && Number(deposit) > 0) {
    lines.push({
      label: transactionType === "MORTGAGE" ? "رهن" : "ودیعه",
      value: formatPrice(deposit),
    });
  }
  if (rent !== null && rent !== undefined && Number(rent) > 0) {
    lines.push({ label: "اجارهٔ ماهانه", value: formatPrice(rent) });
  }
  return lines.length > 0 ? lines : [{ label: "قیمت", value: "—" }];
}

/**
 * One-line price summary aware of the transaction type — for meta
 * descriptions, OG tags, sticky bars, map popups and admin tables,
 * where a bare «۰ تومان» would read as a bug (rent/mortgage rows
 * carry deposit/rent instead of a sale price).
 */
export function formatListingPriceSummary(input: {
  transactionType: string;
  price: string | number | null | undefined;
  rent?: string | number | null;
  deposit?: string | number | null;
}): string {
  const lines = formatListingPrice(input);
  if (input.transactionType === "SALE") {
    return lines[0]?.value ?? "—";
  }
  return lines.map((line) => `${line.label} ${line.value}`).join(" / ");
}
