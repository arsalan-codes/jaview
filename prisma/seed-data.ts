/**
 * Seed data for regions, amenities and categories.
 *
 * Full coverage of all 31 Iranian provinces with their
 * principal cities. Districts/neighborhoods are seeded for a
 * handful of populous areas only (demo data).
 */

import { transliterate } from "@/lib/slug";

/**
 * Iran's 31 provinces (name → canonical slug).
 */
const PROVINCE_SLUGS = [
  ["آذربایجان شرقی", "east-azarbaijan"],
  ["آذربایجان غربی", "west-azarbaijan"],
  ["اردبیل", "ardabil"],
  ["اصفهان", "isfahan"],
  ["ایلام", "ilam"],
  ["بوشهر", "bushehr"],
  ["تهران", "tehran"],
  ["چهارمحال و بختیاری", "chaharmahal-bakhtiari"],
  ["خراسان جنوبی", "south-khorasan"],
  ["خراسان رضوی", "khorasan-razavi"],
  ["خراسان شمالی", "north-khorasan"],
  ["خوزستان", "khuzestan"],
  ["زنجان", "zanjan"],
  ["سمنان", "semnan"],
  ["سیستان و بلوچستان", "sistan-baluchestan"],
  ["فارس", "fars"],
  ["قزوین", "qazvin"],
  ["قم", "qom"],
  ["کردستان", "kurdistan"],
  ["کرمان", "kerman"],
  ["کرمانشاه", "kermanshah"],
  ["کهگیلویه و بویراحمد", "kohgiluyeh-boyer-ahmad"],
  ["گلستان", "golestan"],
  ["گیلان", "gilan"],
  ["لرستان", "lorestan"],
  ["مازندران", "mazandaran"],
  ["مرکزی", "markazi"],
  ["هرمزگان", "hormozgan"],
  ["همدان", "hamadan"],
  ["یزد", "yazd"],
  ["البرز", "alborz"],
] as const;

export const provinces = PROVINCE_SLUGS.map(([name, slug]) => ({
  name,
  slug,
}));

/**
 * Principal cities per province (province slug → city names).
 */
const CITIES_BY_PROVINCE: Record<string, string[]> = {
  "east-azarbaijan": ["تبریز", "مراغه", "مرند", "بناب", "میانه", "سراب", "عجب‌شیر", "هشترود", "جلفا", "ورزقان", "اهر", "کلیبر", "اسکو", "شبستر", "ملکان", "چاراویماق", "بستان‌آباد"],
  "west-azarbaijan": ["ارومیه", "خوی", "سلماس", "مهاباد", "ماکو", "بوکان", "میاندوآب", "سردشت", "پلدشت", "چالدران", "تکاب", "نقده", "پیرانشهر", "اشنویه", "شاهین‌دژ"],
  "ardabil": ["اردبیل", "پارس‌آباد", "مشگین‌شهر", "خلخال", "سرعین", "آستارا", "نمین", "گرمی", "بیله‌سوار", "کوثر"],
  "isfahan": ["اصفهان", "کاشان", "نجف‌آباد", "خمینی‌شهر", "شاهین‌شهر", "سمیرم", "آران و بیدگل", "نطنز", "گولپایگان", "خوانسار", "چادگان", "فریدن", "مبارکه", "شهرضا", "تیران و کرون", "زرین‌شهر", "فلاورجان"],
  "ilam": ["ایلام", "مهران", "دهلران", "آبدانان", "دره‌شهر", "چرداول", "بدره", "سیروان", "ملکشاهی"],
  "bushehr": ["بوشهر", "برازجان", "گناوه", "دیلم", "کنگان", "عسلویه", "دشتستان", "دشتی", "جم", "تنگستان"],
  "tehran": ["تهران", "شهریار", "اسلامشهر", "ورامین", "قرچک", "رباط‌کریم", "پرند", "قدس", "اندیشه", "دماوند", "فیروزکوه", "رودهن", "بومهن", "پاکدشت", "گرمسار", "فشم"],
  "chaharmahal-bakhtiari": ["شهرکرد", "بروجن", "فارسان", "کوهرنگ", "لردگان", "سامان", "بن", "خانمیرزا", "اردل", "کیار"],
  "south-khorasan": ["بیرجند", "قائن", "فردوس", "نهبندان", "طبس", "سربیشه", "سرایان", "خوسف", "زیرکوه", "درمیان"],
  "khorasan-razavi": ["مشهد", "نیشابور", "سبزوار", "تربت حیدریه", "تربت جام", "قوچان", "کاشمر", "گناباد", "تایباد", "چناران", "بردسکن", "درگز", "رشتخوار", "خلیل‌آباد", "کلات", "فریمان", "زاوه", "صالح‌آباد"],
  "north-khorasan": ["بجنورد", "شیروان", "اسفراین", "جاجرم", "مانه و سملقان", "فاروج", "گرمه", "راز"],
  "khuzestan": ["اهواز", "آبادان", "خرمشهر", "دزفول", "اندیمشک", "ماهشهر", "بهبهان", "شوشتر", "شوش", "مسجدسلیمان", "ایذه", "رامهرمز", "گتوند", "دشت آزادگان", "هویزه", "باوی"],
  "zanjan": ["زنجان", "ابهر", "خدابنده", "خرمدره", "ماهنشان", "طارم"],
  "semnan": ["سمنان", "شاهرود", "دامغان", "مهدی‌شهر", "سرخه", "میامی", "طرود", "آرادان"],
  "sistan-baluchestan": ["زاهدان", "زابل", "چابهار", "ایرانشهر", "سراوان", "خاش", "نیک‌شهر", "کنارک", "دلگان", "سرباز", "زهک", "هامون"],
  "fars": ["شیراز", "مرودشت", "اقلید", "آباده", "کازرون", "جهرم", "فسا", "داراب", "لار", "نی‌ریز", "استهبان", "ممسنی", "فیروزآباد", "بیضا", "لامرد"],
  "qazvin": ["قزوین", "تاکستان", "الوند", "بویین‌زهرا", "آبیک", "البرز"],
  "qom": ["قم"],
  "kurdistan": ["سنندج", "سقز", "مریوان", "بانه", "بیجار", "قروه", "دیواندره", "دهگلان", "کامیاران", "سروآباد"],
  "kerman": ["کرمان", "بافت", "زرند", "جیرفت", "رفسنجان", "بم", "سیرجان", "شهربابک", "انار", "راور", "بردسیر", "نرماشیر", "منوجان", "فاریاب", "کهنوج"],
  "kermanshah": ["کرمانشاه", "اسلام‌آباد غرب", "کنگاور", "هرسین", "سنقر", "صحنه", "دالاهو", "جوانرود", "ثلاث باباجانی"],
  "kohgiluyeh-boyer-ahmad": ["یاسوج", "گچساران", "دوگنبدان", "بهمئی", "بویراحمد", "کهگیلویه", "چرام", "باشت"],
  "golestan": ["گرگان", "گنبد کاووس", "علی‌آباد", "آزادشهر", "آق‌قلا", "بندر گز", "بندر ترکمن", "مینودشت", "رامیان", "گالیکش", "کلاله", "مراوه‌تپه"],
  "gilan": ["رشت", "بندرانزلی", "لاهیجان", "لنگرود", "رودسر", "آستانه اشرفیه", "فومن", "شفت", "خمام", "صومعه‌سرا", "ماسال", "تالش", "رضوانشهر", "سیاهکل"],
  "lorestan": ["خرم‌آباد", "بروجرد", "الیگودرز", "دورود", "کوهدشت", "الشتر", "نورآباد", "ازنا", "پلدختر"],
  "mazandaran": ["ساری", "بابل", "آمل", "قائم‌شهر", "بهشهر", "چالوس", "نوشهر", "محمودآباد", "نکا", "بابلسر", "جویبار", "فریدونکنار", "تنکابن", "عباس‌آباد", "رامسر"],
  "markazi": ["اراک", "دلیجان", "محلات", "خمین", "ساوه", "شازند", "زرندیه", "کمیجان"],
  "hormozgan": ["بندرعباس", "قشم", "کیش", "میناب", "بندر لنگه", "رودان", "حاجی‌آباد", "جاسک", "بندر خمیر", "پارسیان", "ابوموسی", "بشاگرد"],
  "hamadan": ["همدان", "ملایر", "نهاوند", "تویسرکان", "اسدآباد", "کبودرآهنگ", "فامنین"],
  "yazd": ["یزد", "میبد", "اردکان", "ابرکوه", "بافق", "مهریز", "تفت", "صدوق"],
  "alborz": ["کرج", "ساوجبلاغ", "نظرآباد", "طالقان", "فردیس", "چهارباغ", "الوند", "محمدشهر"],
};

/** Canonical slug overrides so seed-generated properties keep working. */
const CITY_SLUG_OVERRIDES: Record<string, string> = {
  "تهران": "tehran",
  "شهریار": "shahriar",
  "کرج": "karaj",
  "فشم": "fasham",
  "اصفهان": "isfahan",
  "مشهد": "mashhad",
};

/** Flat city list derived from the per-province map. */
export const cities = Object.entries(CITIES_BY_PROVINCE).flatMap(
  ([provinceSlug, names]) =>
    names.map((name) => ({
      name,
      slug: CITY_SLUG_OVERRIDES[name] ?? transliterate(name),
      provinceSlug,
    })),
);

export const districts = [
  // Tehran
  { name: "منطقه ۱", slug: "district-1", citySlug: "tehran" },
  { name: "منطقه ۲", slug: "district-2", citySlug: "tehran" },
  { name: "منطقه ۶", slug: "district-6", citySlug: "tehran" },
  { name: "صفا باغ", slug: "safa-baq", citySlug: "shahriar" },
  { name: "کردان", slug: "kordan", citySlug: "karaj" },
  { name: "احمدآباد", slug: "ahmadabad", citySlug: "karaj" },
  { name: "رانکو", slug: "rankoo", citySlug: "karaj" },
  { name: "جنت‌آباد", slug: "janatabad", citySlug: "tehran" },
];

export const neighborhoods = [
  { name: "نیاوران", slug: "niavaran", districtSlug: "district-1" },
  { name: "فرمانیه", slug: "farmanieh", districtSlug: "district-1" },
  { name: "زعفرانیه", slug: "zaferanieh", districtSlug: "district-1" },
  { name: "سعادت‌آباد", slug: "saadat-Abad", districtSlug: "district-2" },
  { name: "شهرک غرب", slug: "shahrak-gharb", districtSlug: "district-2" },
];

export const amenities = [
  { name: "آسانسور", slug: "elevator", group: "بخش عمومی" },
  { name: "پارکینگ", slug: "parking", group: "بخش عمومی" },
  { name: "انباری", slug: "storage", group: "بخش عمومی" },
  { name: "بالکن", slug: "balcony", group: "فضای خارجی" },
  { name: "استخر", slug: "pool", group: "بخش رفاهی" },
  { name: "جکوزی", slug: "jacuzzi", group: "بخش رفاهی" },
  { name: "سونا", slug: "sauna", group: "بخش رفاهی" },
  { name: "لابی", slug: "lobby", group: "بخش عمومی" },
  { name: "نگهبانی", slug: "security", group: "بخش عمومی" },
  { name: "آیفون تصویری", slug: "intercom", group: "بخش عمومی" },
  { name: "سیستم صوتی", slug: "sound-system", group: "رفاهی" },
  { name: "دوربین مداربسته", slug: "cctv", group: "امنیت" },
  { name: "مبله", slug: "furnished", group: "داخلی" },
  { name: "گاز کارشناس", slug: "gas", group: "بخش عمومی" },
];

export const unitTypes = [
  { value: "FULLY", label: "تك کامل" },
  { value: "SECTION", label: "بخش" },
  { value: "APARTMENT", label: "آپارتمان" },
  { value: "VILLA", label: "ویلا" },
  { value: "HOUSE", label: "خانه" },
];

/**
 * Cities featured on the home page and the city-map picker.
 * Key: city slug → representative photograph (see scripts/fetch-photos.mjs
 * and public/uploads/photos/credits.json for licensing).
 *
 * Only these twelve carry `imageUrl`, which is also what marks a city
 * `isPopular`; a city with no photo simply has no card.
 */
export const POPULAR_CITIES: Record<string, string> = {
  tehran: "/uploads/photos/city-tehran.webp",
  karaj: "/uploads/photos/city-karaj.webp",
  mashhad: "/uploads/photos/city-mashhad.webp",
  isfahan: "/uploads/photos/city-isfahan.webp",
  shyraz: "/uploads/photos/city-shiraz.webp",
  tbryz: "/uploads/photos/city-tabriz.webp",
  fasham: "/uploads/photos/city-fasham.webp",
  shahriar: "/uploads/photos/city-shahriar.webp",
  ghm: "/uploads/photos/city-qom.webp",
  ahvaz: "/uploads/photos/city-ahvaz.webp",
  rsht: "/uploads/photos/city-rasht.webp",
  yzd: "/uploads/photos/city-yazd.webp",
};

/**
 * Approximate city-centre coordinates (WGS84) for the cities the seeded
 * listing pool draws from, and for every provincial capital as a fallback.
 *
 * These exist because seed properties used to be stamped with a point
 * within ±1° of Tehran no matter which city they claimed to be in — a
 * Mashhad listing was plotted about 800 km west of Mashhad. Offsets are
 * applied per listing in buildSeedProperties so the pins scatter inside
 * the city rather than stacking on its centroid.
 *
 * Coordinates are approximate city centres: good enough for a demo map, and
 * deliberately kept here rather than in the schema so no migration is
 * needed to correct them.
 */
export const CITY_COORDINATES: Record<string, readonly [number, number]> = {
  tehran: [35.6892, 51.389],
  karaj: [35.84, 50.9392],
  shahriar: [35.6256, 51.0635],
  isfahan: [32.6546, 51.668],
  mashhad: [36.2605, 59.6168],
  fasham: [35.9281, 51.5256],
};

/** Provincial capitals, keyed by the province slug. */
export const PROVINCE_COORDINATES: Record<string, readonly [number, number]> = {
  "east-azarbaijan": [38.0804, 46.2919],
  "west-azarbaijan": [37.5521, 45.0756],
  ardabil: [38.2498, 48.2933],
  isfahan: [32.6546, 51.668],
  ilam: [33.6374, 46.4154],
  bushehr: [28.9218, 50.8402],
  tehran: [35.6892, 51.389],
  "chaharmahal-bakhtiari": [32.3255, 50.8555],
  "south-khorasan": [32.8712, 59.2247],
  "khorasan-razavi": [36.2605, 59.6168],
  "north-khorasan": [37.4747, 57.3291],
  khuzestan: [31.3183, 48.6706],
  zanjan: [36.6736, 48.4863],
  semnan: [35.5777, 53.3924],
  "sistan-baluchestan": [29.4967, 60.8647],
  fars: [29.5918, 52.5837],
  qazvin: [36.2796, 50.0049],
  qom: [34.6399, 50.8768],
  kurdistan: [35.3142, 46.9966],
  kerman: [30.2839, 57.0834],
  kermanshah: [34.3142, 47.085],
  "kohgiluyeh-boyer-ahmad": [30.6604, 51.5948],
  golestan: [36.8415, 54.4407],
  gilan: [37.2808, 49.5832],
  lorestan: [34.8069, 48.3526],
  mazandaran: [36.5659, 53.0591],
  markazi: [34.0912, 49.6928],
  hormozgan: [27.1856, 56.2808],
  hamadan: [34.7989, 48.5146],
  yazd: [31.8974, 54.3569],
  alborz: [35.84, 50.9392],
};

/** Provinces ordered first in region lists. */
export const POPULAR_PROVINCE_SLUGS: readonly string[] = [
  "tehran",
  "alborz",
  "khorasan-razavi",
  "isfahan",
  "fars",
  "east-azarbaijan",
  "mazandaran",
  "gilan",
];
