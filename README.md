# جاویو — Jaview

پلتفرم فارسی (RTL) خرید، فروش و اجاره ملک — ملک، ویلا، آپارتمان، زمین، دفتر و مغازه، با مشاوران تأییدشده، نقشه، آگهی‌های واقعی از پایگاه‌داده PostgreSQL و پنل مدیریت.

A production-grade Persian real-estate platform: Next.js 16 (App Router) + React 19 + TypeScript + Tailwind v4 + Prisma 7/PostgreSQL, custom auth with RBAC, URL-driven search, dashboard, admin panel, PWA.

---

## ویژگی‌ها (Features)

| بخش | توضیح |
|---|---|
| صفحه اصلی | جستجوی سریع، دسته‌بندی‌ها، آخرین آگهی‌ها، شهرهای محبوب |
| جستجو و فیلتر | فیلتر استان/شهر/منطقه/محله، نوع ملک، نوع معامله، قیمت/متراژ، امکانات، مرتب‌سازی — همه در URL قابل اشتراک |
| جزئیات آگهی | گالری، امکانات، نقشه، SEO (JSON-LD)، آگهی‌های مرتبط |
| داشبورد | آگهی‌های من، ثبت/ویرایش چندمرحله‌ای با آپلود تصویر، علاقه‌مندی‌ها، پیام‌ها، پروفایل، تغییر رمز |
| پنل مدیریت | KPI + نمودار (recharts)، کاربران، تأیید/رد آگهی، دسته‌بندی‌ها، مناطق، گزارش‌ها، لاگ فعالیت، تنظیمات |
| احراز هویت | ثبت‌نام/ورود/خروج/فراموشی و بازیابی رمز — bcrypt + JWT + سشن قابل لغو در DB |
| دسترسی | ADMIN / AGENT / USER با verifications سمت سرور (`canManageProperty`) |
| اشتراک‌گذاری آگهی | دیالوگ اشتراک‌گذاری با قالب کامل آگهی — تلگرام، واتس‌اپ، اینستاگرام، پیامک، کپی و منوی اشتراک موبایل |
| ابزارهای محاسبه | محاسبه‌گر کمیسیون + مالیات، قیمت هر متر مربع و اقساط وام (`/tools`) — محاسبهٔ محلی در مرورگر |
| دادهٔ نمایشی | آگهی‌ها و پروفایل‌های seed با برچسب «نمونه» / «نمایشی» مشخص شده‌اند و رمز مشترکشان در پروداکشن غیرفعال است |
| PWA | manifest، service worker، صفحه آفلاین |
| موبایل | ناوبری پایینی، منوی فیلتر کشویی، نوار تماس ثابت |

## شروع سریع (Quick Start)

```bash
# ۱) تنظیمات محیطی برای توسعه
cp .env.example .env
# POSTGRES_PASSWORD را با رمز URL-safe (مثلاً openssl rand -hex 24)
# عوض کنید و همان رمز را در DATABASE_URL و DIRECT_URL نیز وارد کنید.
# AUTH_SECRET را با مقدار تصادفی قوی (openssl rand -base64 32) جایگزین کنید.

# ۲) فقط دیتابیس را برای محیط توسعه بالا بیاورید
docker compose up -d db

# ۳) نصب وابستگی‌ها، مهاجرت و داده نمونه
npm ci
npm run db:migrate
npm run db:seed

# ۴) اجرای سرور توسعه
npm run dev

# برای اجرای کانتینر production به‌جای next dev:
# docker compose up -d --build
```

باز کنید: <http://localhost:3000>

### حساب‌های نمونه (فقط محیط توسعه)

| نقش | ایمیل | رمز عبور |
|---|---|---|
| مدیر | `admin@example.com` | `123456789` |
| مشاور | `agent@example.com` | `123456789` |
| کاربر | `user@example.com` | `123456789` |

این حساب‌ها همراه با `npm run db:seed` ساخته می‌شوند و برای
بررسی دستی محلی هستند. روی پروداکشن حذف شده‌اند (با
`node scripts/remove-demo-accounts.mjs`) چون ورود مشترک
به حساب مدیر خطر امنیتی است؛ آن‌ها را دوباره تنها با
اجرای seed در محیط توسعه ببینید.

## کار مشترک با agentهای هوش مصنوعی (Claude Code و …)

این ریپو برای کار هم‌زمان چند agent آماده است:

- `AGENTS.md` قوانین مشترک پروژه است (ساختار، سبک کد، تست‌ها).
  `CLAUDE.md` فقط به همین فایل اشاره می‌کند، بنابراین Claude Code هم
  دقیقاً همان قوانین را می‌خواند.
- `.github/workflows/ci.yml` روی هر push به `main` و هر PR اجرا می‌شود:
  lint → typecheck → unit test → seed → build → E2E.

### راه‌اندازی یک agent جدید روی این ریپو

```bash
git clone git@github.com:arsalan-codes/jaview.git
cd jaview
cp .env.example .env          # سپس AUTH_SECRET را بسازید: openssl rand -base64 32
docker compose up -d          # دیتابیس محلی
npm ci
npm run db:migrate && npm run db:seed
npm run dev
```

پیش از هر commit:

```bash
npm run lint && npm run typecheck && npm test && npm run build
```

تست‌های E2E (`npm run test:e2e`) به دیتابیس seed‌شده و دسترسی به
شبکهٔ بیرونی (tileهای نقشه) نیاز دارند و گاهی به‌خاطر کندی شبکه
flake می‌شوند؛ در آن صورت تست را تنها اجرا و دوباره تکرار کنید.

> متغیرهای محیطی هرگز commit نمی‌شوند (`.env*` در `.gitignore` است)؛
> تنها مرجع، `.env.example` است.

## اسکریپت‌ها

| دستور | کارکرد |
|---|---|
| `npm run dev` | سرور توسعه |
| `npm run build` | ساخت production بدون اتصال به دیتابیس یا اجرای Migration |
| `npm run start` | سرور production |
| `npm run lint` | ESLint (flat config) |
| `npm run typecheck` | TypeScript بدون emit |
| `npm run test` | تست‌های واحد (Vitest) |
| `npm run test:e2e` | تست‌های E2E (Playwright) |
| `npm run db:migrate` | مهاجرت توسعه |
| `npm run db:deploy` | مهاجرت production |
| `npm run db:seed` | داده نمونه |
| `npm run fetch:photos` | دریافت تصاویر آزاد (Openverse) برای بخش‌های سایت |

تصاویر این سایت با مجوزهای آزاد (CC0 / CC BY / CC BY-SA) از Openverse
دریافت و به‌صورت WebP بهینه در `public/uploads/photos` ذخیره می‌شوند؛
ارجاع هر تصویر در `CREDITS.md` و `credits.json` کنار همان فایل‌هاست و
در صفحه «منابع تصاویر» هم نمایش داده می‌شود. اگر تصویری را جایگزین
کردید، اجرای دوباره اسکریپت فهرست ارجاعات را هم به‌روز می‌کند.

> **ترتیب اجرا:** فهرست فایل‌های `public` هنگام راه‌اندازی سرور و هنگام
> `next build` (که خروجی `standalone` می‌سازد) یک‌بار خوانده می‌شود. پس
> `fetch:photos` را **قبل از** `build` / `start` اجرا کنید؛ تصویری که بعد
> از آن اضافه شود تا ری‌استارت سرویس 404 می‌گیرد. در Docker هم تصاویر
> باید پیش از `docker build` موجود باشند.
>
> **جایگزینی بی‌تغییر نام:** کش رمزگذار تصویر بر پایهٔ URL است، بنابراین
> عوض‌کردن محتوای فایلی با همان نام باعث می‌شود `next/image` همان کدگذاری
> قبلی را تحویل دهد و سایت تصویر قدیمی را نشان دهد. `fetch:photos` بعد از
> دریافت هر تصویر، پوشهٔ `.next/cache/images` را خالی می‌کند؛ اگر تصویر را
> دستی جایگزین کردید، این کش را خودتان پاک کنید.

## ساختار

```
prisma/            schema، migrations، seed
src/
  app/             App Router: (public)، (auth)، dashboard، admin، api
  components/      ui/ (shadcn-style)، layout/، search/، property/، dashboard/، admin/، auth/
  config/          catalog (برچسب‌های فارسی enumها)، site
  hooks/           use-session و …
  lib/             auth، rbac، prisma، storage، format، slug، validations helpers
  repositories/    دسترسی به DB
  services/        منطق کسب‌وکار (RBAC، اعلان‌ها، …)
  validations/     Zod schemas مشترک کلاینت/سرور
  generated/       کلاینت تولیدشده Prisma (gitignored)
tests/
  unit/            Vitest
  e2e/             Playwright
```

## تست

```bash
npm run test        # واحد
npm run test:e2e    # اند-تو-اند (نیازمند build و دیتابیس seed‌شده)
```

E2E نیازمند `npx playwright install chromium` و ساخت قبلی (`npm run build`) است؛ کانفیگ به‌صورت خودکار `next start` را بالا می‌آورد.

## استقرار (Deployment)

راهنمای کامل قدم‌به‌قدم برای **Vercel + Neon + R2/S3**:
[`docs/deployment.md`](docs/deployment.md).

### Vercel + Neon (توصیه‌شده)

```bash
# ۱) مهاجرت اسکیما روی Neon
DATABASE_URL="<neon-pooled-url>" DIRECT_URL="<neon-direct-url>" npx prisma migrate deploy
# ۲) ریپو را در Vercel ایمپورت کنید و متغیرهای محیطی را طبق
#    docs/deployment.md تنظیم کنید (STORAGE_DRIVER=s3 الزامی است)
```

### Docker (جایگزین)

```bash
AUTH_SECRET="<random-32-chars>" docker compose up -d --build
# یا:
docker build -t jaview . && docker run -p 3000:3000 --env-file .env jaview
```

`output: "standalone"` فقط هنگام بیلد Docker (با `DOCKER_BUILD=1`) فعال
می‌شود؛ بیلد عادی و `next start` محلی را مختل نمی‌کند.

## ملاحظات امنیتی

- رمز عبور با bcrypt (cost 12) هش می‌شود؛ سشن در DB ذخیره و قابل لغو است (تغییر رمز همه سشن‌ها را می‌بندد).
- آگهی فقط توسط مالک، مشاور تخصیص‌یافته یا ADMIN قابل ویرایش/حذف است (سمت سرور).
- آپلود تصویر: فقط jpg/png/webp، حداکثر ۱۰ مگابایت، نرمال‌سازی WebP با sharp.
- Rate limiting روی endpointهای حساس، هدرهای امنیتی، اعتبارسنجی Zod در تمام ورودی‌ها.
- مختصات نقشه در نمای عمومی ±۰٫۰۰۲ jitter می‌شود (حریم خصوصی).

## فاز ۲ (به‌زودی)

رابط چت کامل، نوتیفیکیشن پوش FCM، اپلیکیشن اندروید Capacitor. اسکیمای DB از هم‌اکنون آماده است.
