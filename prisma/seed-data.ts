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
  { name: "آیفی تصویری", slug: "intercom", group: "بخش عمومی" },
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
 * Key: city slug → representative image (seed scene pool).
 */
export const POPULAR_CITIES: Record<string, string> = {
  tehran: "/uploads/seed/scene-03.webp",
  karaj: "/uploads/seed/scene-05.webp",
  mashhad: "/uploads/seed/scene-07.webp",
  isfahan: "/uploads/seed/scene-09.webp",
  shyraz: "/uploads/seed/scene-11.webp",
  tbryz: "/uploads/seed/scene-13.webp",
  fasham: "/uploads/seed/scene-15.webp",
  shahriar: "/uploads/seed/scene-17.webp",
  ghm: "/uploads/seed/scene-19.webp",
  ahvaz: "/uploads/seed/scene-21.webp",
  rsht: "/uploads/seed/scene-23.webp",
  yzd: "/uploads/seed/scene-24.webp",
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
