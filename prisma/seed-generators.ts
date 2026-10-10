import type {
  PropertyType,
  TransactionType,
} from "@/generated/prisma/enums";
import { prisma } from "@/lib/prisma";
import { toPersianDigits } from "@/lib/format";
import { buildSlug, shortId } from "@/lib/slug";

import { CITY_COORDINATES, PROVINCE_COORDINATES } from "./seed-data";

/**
 * Builds the demo dataset (spec §45–§46):
 *   1 admin, 5 agents, 20 users, 50+ properties, regions, amenities.
 *
 * Demo password for every seeded account: 123456789
 * (development only — production seeds must use real, unique passwords).
 */

export const DEMO_PASSWORD = "123456789";

type SeedUserInput = {
  name: string;
  email: string;
  phone: string | null;
  role: "ADMIN" | "AGENT" | "USER";
  officeName?: string;
  bio?: string;
};

export function buildSeedUsers(): SeedUserInput[] {
  const agents = [
    {
      name: "سارا محمدی",
      email: "sara@malekano.ir",
      officeName: "دفتر املاک آفتاب",
      bio: "مشاور املاک با ۱۰ سال تجربه در کرج و تهران",
    },
    {
      name: "علی رضایی",
      email: "ali@malekano.ir",
      officeName: "املاک اقتصادی رضایی",
      bio: "متخصص خرید و فروش ملک مسکونی در تهران",
    },
    {
      name: "مریم کریمی",
      email: "maryam@malekano.ir",
      officeName: "دفتر املاک پارسیان",
      bio: "مشاور تخصصی املاک تجاری و اداری",
    },
    {
      name: "حسین احمدی",
      email: "hossein@malekano.ir",
      officeName: "املاک کوهسار",
      bio: "ویلا و ملک فاخر در کرج و اطراف",
    },
    {
      name: "زهرا ناصری",
      email: "zahra@malekano.ir",
      officeName: "دفتر املاک نگین",
      bio: "مشاور املاک در اصفهان و مشهد",
    },
  ].map((a, i) => ({
    ...a,
    // 11-digit mobile: 0912 + 7 digits (the old 9-digit slice made
    // a 13-digit number that broke the wa.me links — brief §4.5).
    phone: `0912${String(1000000 + i * 137913).slice(0, 7)}`,
    role: "AGENT" as const,
  }));

  const users = Array.from({ length: 20 }, (_, i) => ({
    name: `کاربر ${i + 1}`,
    email: `user${i + 1}@example.com`,
    phone: `0913${String(1000000 + i * 79197).slice(0, 7)}`,
    role: "USER" as const,
  }));

  // Spec §46 demo accounts: a canonical agent and user for
  // quick manual testing (documented in the README).
  const demoAgent = {
    name: "مشاور نمونه",
    email: "agent@example.com",
    phone: "09120000001",
    role: "AGENT" as const,
    officeName: "دفتر املاک نمونه",
    bio: "حساب مشاور نمونه برای تست — دارای آگهی‌های نمونه",
  };
  const demoUser = {
    name: "کاربر نمونه",
    email: "user@example.com",
    phone: "09120000002",
    role: "USER" as const,
  };

  return [
    {
      name: "مدیر سیستم",
      email: "admin@example.com",
      phone: null,
      role: "ADMIN",
    },
    demoAgent,
    ...agents,
    demoUser,
    ...users,
  ];
}

export function buildSeedCategories() {
  return [
    { name: "فروش", slug: "sale", icon: "Home", href: "/properties?transaction=SALE", sortOrder: 1 },
    { name: "اجاره", slug: "rent", icon: "KeyRound", href: "/properties?transaction=RENT", sortOrder: 2 },
    { name: "رهن", slug: "mortgage", icon: "Landmark", href: "/properties?transaction=MORTGAGE", sortOrder: 3 },
    { name: "زمین", slug: "land", icon: "Layers", href: "/properties?type=LAND", sortOrder: 4 },
    { name: "ویلا", slug: "villa", icon: "Castle", href: "/properties?type=VILLA", sortOrder: 5 },
    { name: "آپارتمان", slug: "apartment", icon: "Building2", href: "/properties?type=APARTMENT", sortOrder: 6 },
    { name: "دفتر", slug: "office", icon: "Briefcase", href: "/properties?type=OFFICE", sortOrder: 7 },
    { name: "مغازه", slug: "shop", icon: "Store", href: "/properties?type=SHOP", sortOrder: 8 },
  ];
}

const PROPERTY_POOL: Array<{
  title: string;
  propertyType: PropertyType;
  transactionType: TransactionType;
  citySlug: string;
  districtSlug: string | null;
  neighborhoodSlug: string | null;
  area: number;
  bedrooms: number;
  bathrooms: number;
  parking: number;
  floor: number | null;
  totalFloors: number | null;
  yearBuilt: number | null;
  price: number;
  deposit?: number;
  rent?: number;
  description: string;
}> = [
  {
    title: "ویلای مدرن در کردان با استخر و نمای سنگی",
    propertyType: "VILLA",
    transactionType: "SALE",
    citySlug: "karaj",
    districtSlug: "kordan",
    neighborhoodSlug: null,
    area: 350,
    bedrooms: 4,
    bathrooms: 3,
    parking: 2,
    floor: 1,
    totalFloors: 2,
    yearBuilt: 1400,
    price: 12_500_000_000,
    description:
      "ویلایی مدرن در بهترین محله کردان با نمای سنگی و تراورتن، فضای سبز اختصاصی، استخر تابستانی، دو پارکینگ و آسانسور. طراحی نوین، ساخت ۱۴۰۰، کف پارکت چوبی و سیستم صوتی و نوری هوشمند. مناسب برای خانواده‌هایی که به آرامش و طبیعت اهمیت می‌دهند.",
  },
  {
    title: "آپارتمان ۸۵ متری لوکس در نیاوران تهران",
    propertyType: "APARTMENT",
    transactionType: "SALE",
    citySlug: "tehran",
    districtSlug: "district-1",
    neighborhoodSlug: "niavaran",
    area: 85,
    bedrooms: 2,
    bathrooms: 1,
    parking: 1,
    floor: 8,
    totalFloors: 12,
    yearBuilt: 1398,
    price: 7_800_000_000,
    description:
      "آپارتمان ۸۵ متری در خیابان نیاوَران، طبقه هشتم از دوازده، نمای شرقی با دید به کوه. کف پارکت، آشپزخانه ایتالیایی، آسانسور، پارکینگ، انباری و بالکن. ساختمان مدرن با نگهبانی و دوربین مداربسته.",
  },
  {
    title: "آپارتمان ۱۱۰ متری در سعادت‌آباد با بالکن بزرگ",
    propertyType: "APARTMENT",
    transactionType: "SALE",
    citySlug: "tehran",
    districtSlug: "district-2",
    neighborhoodSlug: "saadat-Abad",
    area: 110,
    bedrooms: 3,
    bathrooms: 2,
    parking: 1,
    floor: 4,
    totalFloors: 7,
    yearBuilt: 1395,
    price: 6_200_000_000,
    description:
      "آپارتمان ۱۱۰ متری در سعادت‌آباد، طبقه چهارم از هفت، سه خواب، دو سرویس بهداشتی، بالکن بزرگ با نمای شمالی. ساختمان نوساز با آسانسور، پارکینگ و انباری. به فروش می‌رسد.",
  },
  {
    title: "خانه ویلایی ۲۴۰ متری در فرمانیه",
    propertyType: "HOUSE",
    transactionType: "SALE",
    citySlug: "tehran",
    districtSlug: "district-1",
    neighborhoodSlug: "farmanieh",
    area: 240,
    bedrooms: 5,
    bathrooms: 4,
    parking: 2,
    floor: 1,
    totalFloors: 2,
    yearBuilt: 1390,
    price: 18_900_000_000,
    description:
      "خانه ویلایی ۲۴۰ متری در فرمانیه، دو طبقه، پنج خواب، چهار سرویس، دو پارکینگ. حیاط بزرگ با فضای سبز، سالن پذیرایی رسمی و غیررسمی. منطقه آرام و دسترسی عالی به بزرگراه مدرس.",
  },
  {
    title: "دفتر اداری ۱۲۰ متری در مرکز تهران",
    propertyType: "OFFICE",
    transactionType: "SALE",
    citySlug: "tehran",
    districtSlug: "district-6",
    neighborhoodSlug: null,
    area: 120,
    bedrooms: 3,
    bathrooms: 2,
    parking: 2,
    floor: 10,
    totalFloors: 18,
    yearBuilt: 1399,
    price: 9_500_000_000,
    description:
      "دفتر اداری ۱۲۰ متری در طبقه دهم از هجده، سه اتاق کاری، دو سرویس، دو پارکینگ. ساختمان اداری مدرن با سه آسانسور، نگهبانی و سیستم تهویه مرکزی. مناسب برای شرکت‌های مشاوره و IT.",
  },
  {
    title: "مغازه ۷۵ متری در شهرک غرب",
    propertyType: "SHOP",
    transactionType: "SALE",
    citySlug: "tehran",
    districtSlug: "district-2",
    neighborhoodSlug: "shahrak-gharb",
    area: 75,
    bedrooms: 1,
    bathrooms: 1,
    parking: 1,
    floor: 1,
    totalFloors: 4,
    yearBuilt: 1396,
    price: 5_300_000_000,
    description:
      "مغازه ۷۵ متری در پایین خیابان اصلی شهرک غرب، نمای شرقی، دهانه ۸ متری، سرویس بهداشتی و پارکینگ. تردد بالا، مناسب برای فروشگاه، کافه و یا کلینیک.",
  },
  {
    title: "آپارتمان ۶۰ متری در جنت‌آباد",
    propertyType: "APARTMENT",
    transactionType: "RENT",
    citySlug: "tehran",
    districtSlug: "district-2",
    neighborhoodSlug: null,
    area: 60,
    bedrooms: 1,
    bathrooms: 1,
    parking: 1,
    floor: 3,
    totalFloors: 6,
    yearBuilt: 1394,
    price: 0,
    deposit: 2_500_000_000,
    rent: 45_000_000,
    description:
      "آپارتمان ۶۰ متری در جنت‌آباد، یک خواب، یک سرویس، آشپزخانه مجزا، بالکن، آسانسور، پارکینگ و انباری. ساختمان آپارتمانی نوساز با نگهبانی. قابل اجاره به خانواده یا شخص حقیقی.",
  },
  {
    title: "آپارتمان ۹۵ متری در احمدآباد کرج",
    propertyType: "APARTMENT",
    transactionType: "RENT",
    citySlug: "karaj",
    districtSlug: "ahmadabad",
    neighborhoodSlug: null,
    area: 95,
    bedrooms: 2,
    bathrooms: 1,
    parking: 1,
    floor: 5,
    totalFloors: 9,
    yearBuilt: 1397,
    price: 0,
    deposit: 3_000_000_000,
    rent: 60_000_000,
    description:
      "آپارتمان ۹۵ متری در احمدآباد کرج، دو خواب، یک سرویس، بالکن، آسانسور، پارکینگ. نزدیک به پارک جنگلی و مراکز خرید. مناسب برای خانواده کوچک.",
  },
  {
    title: "زمین ۴۰۰ متری در فشم برای ساخت ویلا",
    propertyType: "LAND",
    transactionType: "SALE",
    citySlug: "fasham",
    districtSlug: null,
    neighborhoodSlug: null,
    area: 400,
    bedrooms: 0,
    bathrooms: 0,
    parking: 0,
    floor: null,
    totalFloors: null,
    yearBuilt: null,
    price: 4_800_000_000,
    description:
      "زمین ۴۰۰ متری در فشم با سند قطعه واحد، کوچه ۶ متری، دسترسی آسفالت، مناسب برای ساخت ویلای مسکونی. قیمت مناسب با امکان اقساط از مالک.",
  },
  {
    title: "ویلای ۲۸۰ متری با استخر در رانکو",
    propertyType: "VILLA",
    transactionType: "RENT",
    citySlug: "karaj",
    districtSlug: "rankoo",
    neighborhoodSlug: null,
    area: 280,
    bedrooms: 4,
    bathrooms: 3,
    parking: 2,
    floor: 1,
    totalFloors: 2,
    yearBuilt: 1401,
    price: 0,
    deposit: 12_000_000_000,
    rent: 120_000_000,
    description:
      "ویلای اجاره‌ای ۲۸۰ متری در رانکو با استخر تابستانی، جکوزی، سونا، چهار خواب، سه سرویس، دو پارکینگ. ساخت ۱۴۰۱، وسایل کاملاً مبله و لوکس. مناسب برای اقامت طولانی یا تعطیلات.",
  },
  {
    title: "آپارتمان ۱۳۵ متری در زعفرانیه",
    propertyType: "APARTMENT",
    transactionType: "SALE",
    citySlug: "tehran",
    districtSlug: "district-1",
    neighborhoodSlug: "zaferanieh",
    area: 135,
    bedrooms: 3,
    bathrooms: 2,
    parking: 2,
    floor: 6,
    totalFloors: 10,
    yearBuilt: 1402,
    price: 11_200_000_000,
    description:
      "آپارتمان ۱۳۵ متری نوساز در زعفرانیه، سه خواب، دو سرویس، دو پارکینگ، انباری و آسانسور. طراحی نوین، کف سرامیک ایتالیایی و پارکت چوبی در اتاق‌ها. ساخت ۱۴۰۲.",
  },
  {
    title: "ملک تجاری ۱۸۰ متری در مشهد",
    propertyType: "COMMERCIAL",
    transactionType: "SALE",
    citySlug: "mashhad",
    districtSlug: null,
    neighborhoodSlug: null,
    area: 180,
    bedrooms: 4,
    bathrooms: 2,
    parking: 3,
    floor: 2,
    totalFloors: 5,
    yearBuilt: 1398,
    price: 8_700_000_000,
    description:
      "ملک تجاری ۱۸۰ متری در مشهد، چهار اتاق، دو سرویس، سه پارکینگ. دسترسی عالی به خیابان‌های اصلی و مراکز خرید. مناسب برای هتل، رستوران یا مرکز تخصصی.",
  },
  {
    title: "آپارتمان ۷۲ متری در اصفهان",
    propertyType: "APARTMENT",
    transactionType: "SALE",
    citySlug: "isfahan",
    districtSlug: null,
    neighborhoodSlug: null,
    area: 72,
    bedrooms: 2,
    bathrooms: 1,
    parking: 1,
    floor: 2,
    totalFloors: 5,
    yearBuilt: 1396,
    price: 3_200_000_000,
    description:
      "آپارتمان ۷۲ متری در اصفهان، دو خواب، یک سرویس، آشپزخانه مجزا، بالکن، آسانسور و پارکینگ. ساختمان نوساز با حیاط بزرگ و فضای سبز.",
  },
  {
    title: "خانه ۱۶۰ متری در شهریار",
    propertyType: "HOUSE",
    transactionType: "SALE",
    citySlug: "shahriar",
    districtSlug: "safa-baq",
    neighborhoodSlug: null,
    area: 160,
    bedrooms: 4,
    bathrooms: 2,
    parking: 2,
    floor: 1,
    totalFloors: 2,
    yearBuilt: 1392,
    price: 4_500_000_000,
    description:
      "خانه ۱۶۰ متری در صفا‌باغ شهریار، دو طبقه، چهار خواب، دو سرویس، دو پارکینگ. حیاط با فضای سبز و باغچه. آب و گاز شهری و اینترنت فیبر نوری.",
  },
  {
    title: "رهن ویلایی ۳۰۰ متری در کردان",
    propertyType: "VILLA",
    transactionType: "MORTGAGE",
    citySlug: "karaj",
    districtSlug: "kordan",
    neighborhoodSlug: null,
    area: 300,
    bedrooms: 4,
    bathrooms: 3,
    parking: 2,
    floor: 1,
    totalFloors: 2,
    yearBuilt: 1399,
    price: 0,
    deposit: 25_000_000_000,
    description:
      "ویلای ۳۰۰ متری در کردان، چهار خواب، سه سرویس، استخر، سونا، دو پارکینگ. ساخت ۱۳۹۹، تراورتن و کف پارکت چوبی. با رهن کامل قابل معامله.",
  },
  {
    title: "آپارتمان ۵۵ متری رهنی در تهران",
    propertyType: "APARTMENT",
    transactionType: "MORTGAGE",
    citySlug: "tehran",
    districtSlug: "district-6",
    neighborhoodSlug: null,
    area: 55,
    bedrooms: 1,
    bathrooms: 1,
    parking: 1,
    floor: 4,
    totalFloors: 8,
    yearBuilt: 1393,
    price: 0,
    deposit: 8_500_000_000,
    description:
      "آپارتمان ۵۵ متری در تهران، یک خواب، یک سرویس، آشپزخانه مجزا، بالکن، آسانسور و پارکینگ. با رهن کامل قابل معامله. مناسب برای سرمایه‌گذاری.",
  },
  {
    title: "دفتر اداری ۸۵ متری",
    propertyType: "OFFICE",
    transactionType: "RENT",
    citySlug: "tehran",
    districtSlug: "district-1",
    neighborhoodSlug: null,
    area: 85,
    bedrooms: 2,
    bathrooms: 1,
    parking: 1,
    floor: 7,
    totalFloors: 14,
    yearBuilt: 1397,
    price: 0,
    deposit: 6_000_000_000,
    rent: 95_000_000,
    description:
      "دفتر اداری ۸۵ متری در طبقه هفتم از چهارده، دو اتاق کاری، سرویس، پارکینگ. ساختمان مدرن با دو آسانسور و نگهبانی. اجاره سالانه.",
  },
  {
    title: "مغازه ۱۲۰ متری در کرج",
    propertyType: "SHOP",
    transactionType: "SALE",
    citySlug: "karaj",
    districtSlug: "rankoo",
    neighborhoodSlug: null,
    area: 120,
    bedrooms: 1,
    bathrooms: 1,
    parking: 2,
    floor: 1,
    totalFloors: 3,
    yearBuilt: 1398,
    price: 7_100_000_000,
    description:
      "مغازه ۱۲۰ متری در رانکو کرج، دهانه ۱۰ متری، دو پارکینگ، سرویس بهداشتی و انباری. تردد بالا در اطراف، مناسب برای فروشگاه و سوپرمارکت.",
  },
];

function seededRandom(seed: number) {
  // Deterministic pseudo-random for repeatable seeds.
  let x = seed;
  return () => {
    x = (x * 9301 + 49297) % 233280;
    return x / 233280;
  };
}

/** Street lines used to compose a plausible Persian address. */
const STREET_NAMES = [
  "خیابان اصلی",
  "خیابان ولیعصر",
  "خیابان آزادی",
  "خیابان انقلاب",
  "کوچه بهار",
  "کوچه ۱۲",
  "بزرگراه فتح",
];

/**
 * Persian addresses read largest to smallest: city › district ›
 * neighbourhood › street, joined with Arabic commas.
 *
 * The previous version hard-coded a literal "تهران،" prefix for every
 * listing and interpolated the raw *slugs* of the district, so a Karaj
 * property was advertised as "تهران، kordan".
 */
function buildAddress(
  cityName: string,
  districtName?: string | null,
  neighborhoodName?: string | null,
  street?: string | null,
): string {
  const parts = [cityName, districtName, neighborhoodName, street].filter(
    (part): part is string => Boolean(part),
  );
  return [...new Set(parts)].join("، ");
}

export async function buildSeedProperties(images: string[]) {
  const rand = seededRandom(42);
  // Seeded listings are owned by the five named agents only.
  // The demo agent (agent@example.com) is a shared-login
  // account that gets removed from production, and
  // Property.createdById is CASCADE — anything it owns
  // would be deleted with the account.
  const agents = await prisma.user.findMany({
    where: {
      role: "AGENT",
      status: "ACTIVE",
      email: { not: "agent@example.com" },
    },
    select: { id: true, agentProfile: { select: { id: true } } },
    orderBy: { createdAt: "asc" },
  });

  const amenityMap = await prisma.amenity.findMany({
    where: { isActive: true },
    select: { id: true, slug: true },
  });

  const cityRows = await prisma.city.findMany({
    select: {
      id: true,
      slug: true,
      name: true,
      provinceId: true,
      province: { select: { slug: true } },
      districts: { select: { id: true, slug: true, name: true } },
    },
  });

  const neighborhoodRows = await prisma.neighborhood.findMany({
    select: {
      id: true,
      slug: true,
      name: true,
      district: { select: { id: true } },
    },
  });

  const cityOf = (slug: string) => cityRows.find((c) => c.slug === slug);
  const districtOf = (citySlug: string, slug: string | null) => {
    if (!slug) return null;
    const city = cityOf(citySlug);
    return city?.districts.find((d) => d.slug === slug) ?? null;
  };
  const neighborhoodOf = (slug: string | null, districtId: string | null) => {
    if (!slug || !districtId) return null;
    return (
      neighborhoodRows.find(
        (n) => n.slug === slug && n.district.id === districtId,
      ) ?? null
    );
  };

  const result = [];

  for (let i = 0; i < 50; i += 1) {
    const base = PROPERTY_POOL[i % PROPERTY_POOL.length];
    const agent = agents[Math.floor(rand() * agents.length)];
    const city = cityOf(base.citySlug)!;
    const district = districtOf(base.citySlug, base.districtSlug);
    const neighborhood = neighborhoodOf(base.neighborhoodSlug, district?.id ?? null);

    // Every listing lands inside its own city. The previous build stamped a
    // point within ±1° of Tehran on all 50 listings, so a Mashhad property
    // was plotted roughly 800 km from Mashhad.
    const coords =
      CITY_COORDINATES[city.slug] ??
      PROVINCE_COORDINATES[city.province.slug] ??
      CITY_COORDINATES.tehran;

    // Vary price slightly per listing so duplicates look distinct.
    const priceJitter = 1 + (i - 25) * 0.008;
    const price = base.price > 0 ? Math.round(base.price * priceJitter) : 0;
    const deposit = base.deposit
      ? Math.round(base.deposit * priceJitter)
      : null;
    const rent = base.rent ? Math.round(base.rent * priceJitter) : null;

    const status =
      i % 14 === 13 ? ("SOLD" as const) : i % 11 === 10 ? ("PENDING" as const) : ("PUBLISHED" as const);
    const featured = i % 6 === 0 && status === "PUBLISHED";

    const publishedAt =
      status === "PUBLISHED"
        ? new Date(Date.now() - Math.floor(rand() * 30) * 86400000)
        : null;

    // Pick 3 distinct images for the gallery.
    const picked = new Set<number>();
    while (picked.size < 3) {
      picked.add(Math.floor(rand() * images.length));
    }
    const gallery = [...picked].map((index, order) => ({
      url: images[index],
      alt: base.title,
      sortOrder: order,
      isPrimary: order === 0,
      width: 1200,
      height: 800,
      size: 8_000 + index * 300,
    }));

    const coreAmenitySlugs =
      base.propertyType === "LAND"
        ? []
        : ["elevator", "parking", "storage", "balcony", "security"];
    const chosenSlugSet = new Set<string>(coreAmenitySlugs);
    // Add a couple of extra amenities deterministically.
    amenityMap.forEach((row, index) => {
      if (index % 5 === i % 5) chosenSlugSet.add(row.slug);
    });
    const chosenAmenityIds = new Set<string>(
      [...chosenSlugSet]
        .map((slug) => amenityMap.find((a) => a.slug === slug)?.id)
        .filter((id): id is string => Boolean(id)),
    );

    const slug = `${buildSlug(base.title)}-${shortId(4)}${String(i + 1).padStart(2, "0")}`;

    // Repeats of a pool entry are genuinely different listings: the area
    // varies deterministically, and the title (and description's first
    // «N متری» mention) carries the real varied area instead of a bare
    // counter — no Latin digits, no duplicated titles (brief §3.1/§5).
    const cycle = Math.floor(i / PROPERTY_POOL.length);
    const areaStep = [0, 4, -3, 6, -5, 2][i % 6];
    const area = Math.max(20, base.area + areaStep);
    const withVariedArea = (text: string): string =>
      text.replace(/([۰-۹]+) متری/, `${toPersianDigits(area)} متری`);
    const ordinal = ["", "دوم", "سوم", "چهارم", "پنجم"][cycle] ?? "";
    const title =
      cycle === 0
        ? base.title
        : /([۰-۹]+) متری/.test(base.title)
          ? withVariedArea(base.title)
          : `${base.title} ${ordinal}`.trim();

    result.push({
      slug,
      title,
      description: withVariedArea(base.description),
      transactionType: base.transactionType,
      propertyType: base.propertyType,
      status,
      featured,
      price: String(price),
      rent: rent ? String(rent) : null,
      deposit: deposit ? String(deposit) : null,
      area,
      bedrooms: base.bedrooms,
      bathrooms: base.bathrooms,
      parking: base.parking,
      floor: base.floor,
      totalFloors: base.totalFloors,
      yearBuilt: base.yearBuilt,
      hasElevator: chosenSlugSet.has("elevator"),
      hasStorage: chosenSlugSet.has("storage"),
      hasBalcony: chosenSlugSet.has("balcony"),
      hasPool: base.propertyType === "VILLA" || base.propertyType === "HOUSE",
      isFurnished: base.transactionType === "RENT" && i % 3 === 0,
      provinceId: city.provinceId,
      cityId: city.id,
      districtId: district?.id ?? null,
      neighborhoodId: neighborhood?.id ?? null,
      // ~5.5 km scatter: pins spread across the city instead of stacking
      // exactly on its centroid.
      latitude: coords[0] + (rand() - 0.5) * 0.05,
      longitude: coords[1] + (rand() - 0.5) * 0.05,
      // Seeded listings carry a real pin, so they are born confirmed —
      // publishing is gated on this flag (see property.service.ts).
      locationConfirmed: true,
      address: buildAddress(
        city.name,
        district?.name,
        neighborhood?.name,
        STREET_NAMES[i % STREET_NAMES.length],
      ),
      agentId: agent.agentProfile?.id ?? null,
      createdById: agent.id,
      updatedById: agent.id,
      viewCount: Math.floor(rand() * 900) + 5,
      publishedAt,
      expiresAt: publishedAt
        ? new Date(publishedAt.getTime() + 90 * 86400000)
        : null,
      images: { create: gallery },
      amenities: {
        create: [...chosenAmenityIds].map((amenityId) => ({ amenityId })),
      },
      features: {
        create: [
          { key: "نوع کف", value: i % 2 === 0 ? "پارکت چوبی" : "سرامیک" },
          { key: "جهت ساختمان", value: i % 3 === 0 ? "شمالی" : "شرقی" },
        ],
      },
    });
  }

  return result;
}

export async function buildSeedActivity(
  userIds: string[],
): Promise<
  {
    action: "LOGIN" | "REGISTER" | "CREATE_PROPERTY";
    userId: string;
    ip: string;
  }[]
> {
  return userIds.slice(0, 10).map((userId, index) => ({
    action: index === 0 ? "LOGIN" : "REGISTER",
    userId,
    ip: `185.${index}.${index * 3}.${index * 7}`,
  }));
}
