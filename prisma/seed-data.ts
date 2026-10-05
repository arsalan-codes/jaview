/**
 * Seed data for regions, amenities and categories.
 * Compact but real-world coverage for Tehran, Karaj, Isfahan, Mashhad.
 */

export const provinces = [
  { name: "تهران" , slug: "tehran"},
  { name: "البرز", slug: "alborz" },
  { name: "اصفهان", slug: "isfahan" },
  { name: "خراسان رضوی", slug: "khorasan-razavi" },
];

export const cities = [
  { name: "تهران", slug: "tehran", provinceSlug: "tehran" },
  { name: "شهریار", slug: "shahriar", provinceSlug: "tehran" },
  { name: "کرج", slug: "karaj", provinceSlug: "alborz" },
  { name: "فشم", slug: "fasham", provinceSlug: "tehran" },
  { name: "اصفهان", slug: "isfahan", provinceSlug: "isfahan" },
  { name: "مشهد", slug: "mashhad", provinceSlug: "khorasan-razavi" },
];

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
