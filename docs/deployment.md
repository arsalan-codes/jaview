# ملکانو — راهنمای دیپلوی (Vercel + Neon)

معماری پروداکشن: **Vercel** (اپلیکیشن) + **Neon** (دیتابیس Postgres
serverless) + **Cloudflare R2 یا AWS S3** (فایل‌های آپلودی — تصاویر و
مدل‌های سه‌بعدی).

> چرا آپلودها روی object storage؟ فایل‌سیستم Vercel فقط-خواندنی است و
> بین دیپلوی‌ها پاک می‌شود؛ درایور `local` فقط برای توسعه و دیپلوی
> Docker (با volume) کار می‌کند.

## ۱. دیتابیس — Neon

۱. در [neon.tech](https://neon.tech) حساب بسازید و یک **Project** جدید
   بسازید (region نزدیک به ایران: `aws eu-central-1` فرانکفورت).
۲. از Dashboard دو connection string بگیرید:
   - **Pooled** (host شامل `-pooler`) → برای `DATABASE_URL`
   - **Direct** (بدون `-pooler`) → برای `DIRECT_URL` (migrate)
۳. حتماً `?sslmode=require` انتهای هر دو باشد.

نکته: کد با `@prisma/adapter-pg` (Prisma 7، client بدون Rust) وصل
می‌شود؛ با connection string پُل‌شده Neon سازگار است و نیازی به
درایور جداگانه نیست.

## ۲. مهاجرت دیتابیس

قبل از اولین دیپلوی، اسکیمارا روی Neon اجرا کنید:

```bash
DATABASE_URL="<neon-pooled-url>" \
DIRECT_URL="<neon-direct-url>" \
npx prisma migrate deploy
```

دیتای اولیه (اختیاری — دسته‌بندی‌ها، شهرها، حساب‌های نمونه):

```bash
DATABASE_URL="<neon-pooled-url>" \
DIRECT_URL="<neon-direct-url>" \
npx tsx prisma/seed.ts
```

> در پروداکشن حساب‌های نمونه را حذف کنید یا رمز آن‌ها را عوض کنید.

## ۳. Object storage — Cloudflare R2 (پیشنهادی)

۱. در [dash.cloudflare.com](https://dash.cloudflare.com) یک **R2 Bucket**
   بسازید (مثلاً `malekano-uploads`).
۲. از بخش **R2 → Manage R2 API Tokens** یک Token بسازید
   (Object Read & Write، فقط برای همین باکت) — `Access Key` و
   `Secret Key` را نگه دارید. Account ID هم از URL داشبورد مشخص است.
۳. دسترسی عمومی خواندن: یا **R2.dev subdomain** را برای باکت فعال کنید
   یا یک **Custom Domain** به باکت وصل کنید.

معادل S3 هم کار می‌کند (endpoint خالی، region واقعی).

## ۴. اپلیکیشن — Vercel

۱. ریپو را به GitHub/GitLab پوش کنید و در
   [vercel.com](https://vercel.com) **Import Project** کنید.
   Vercel خودش `npm run build` را اجرا می‌کند (Prisma generate هم
   داخل همان اسکریپت است).
۲. ریجن توابع را روی `fra1` بگذارید — از قبل در `vercel.json` تنظیم
   شده (نزدیک‌ترین ریجن به ایران).
۳. متغیرهای محیطی (Project → Settings → Environment Variables):

| متغیر | مقدار | یادداشت |
| --- | --- | --- |
| `DATABASE_URL` | URL پُل‌شدهٔ Neon | `?sslmode=require` |
| `DIRECT_URL` | URL مستقیم Neon | برای migrate |
| `AUTH_SECRET` | خروجی `openssl rand -base64 32` | در هر محیط متفاوت |
| `NEXT_PUBLIC_APP_URL` | `https://<دامنه>` | آدرس عمومی سایت |
| `TRUSTED_PROXY_HOPS` | `1` | پشت پروکسی Vercel |
| `STORAGE_DRIVER` | `s3` | یا `r2` |
| `STORAGE_BUCKET` | `malekano-uploads` | |
| `STORAGE_REGION` | `auto` | برای R2 |
| `STORAGE_ENDPOINT` | `https://<accountid>.r2.cloudflarestorage.com` | برای R2 |
| `STORAGE_ACCESS_KEY` | کلید R2 | |
| `STORAGE_SECRET_KEY` | کلید مخفی R2 | |
| `STORAGE_PUBLIC_URL` | `https://<دامنه-عمومی-باکت>` | به next/image اضافه می‌شود |
| `NEXT_PUBLIC_ALLOWED_MODEL_HOSTS` | همان دامنه-عمومی-باکت | سیاست URL مدل سه‌بعدی |
| `MODEL_MAX_MB` | `30` | سقف حجم مدل |

> `NEXT_PUBLIC_*` هنگام بیلد داخل باندل کلاینت inline می‌شود —
> تغییرشان نیازمند **Redeploy** است.

۴. **Deploy** بزنید.

## ۵. دامنه

Project → Settings → Domains → دامنهٔ خود را اضافه کنید و رکوردهای
DNS را طبق راهنمای Vercel تنظیم کنید (برای `malekano.ir` یک رکورد
`A` یا `CNAME`). گواهی TLS خودکار صادر می‌شود.

## ۶. چک‌لیست بعد از دیپلوی

- [ ] صفحهٔ اصلی و جزئیات آگهی باز می‌شود
- [ ] ورود/ثبت‌نام کار می‌کند (کوکی `malekano_session`)
- [ ] آپلود تصویر → فایل در R2 ذخیره و نمایش داده می‌شود
- [ ] آپلود مدل GLB → بررسی سمت سرور → نمایش سه‌بعدی روی نقشه
- [ ] نقشه ۳بعدی و fallback ۲بعدی (مرورگر بدون WebGL)
- [ ] PWA: manifest و service worker (`malekano-static-v2`)
- [ ] اتریبیویشن OpenStreetMap/Esri روی نقشه‌ها دیده می‌شود

## دیپلوی Docker (جایگزین)

اگر به‌جای Vercel روی سرور خودتان دیپلوی می‌کنید: `Dockerfile`
چندمرحله‌ای آماده است (`output: standalone` فقط با `DOCKER_BUILD=1`
فعال می‌شود) و `docker-compose.yml` دیتابیس و اپ را با هم بالا
می‌آورد:

```bash
AUTH_SECRET="<random-32-chars>" docker compose up -d --build
```

فایل‌های آپلودی در volume `amlakplus_uploads` می‌مانند.
