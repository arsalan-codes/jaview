# جاویو — راهنمای دیپلوی (Vercel + Neon)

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

## پیکربندی نقشه پشتیبان

برای سوییچ خودکار هنگام اختلال سرویس اصلی، یک tile/style provider دوم (ترجیحاً self-hosted یا سرویسی با مجوز مناسب استفاده تجاری) انتخاب کنید و URL و Attribution رسمی آن را در تنظیمات محیط وارد کنید:

- `NEXT_PUBLIC_MAP_FALLBACK_STYLE_URL` و `NEXT_PUBLIC_MAP_FALLBACK_ATTRIBUTION` برای MapLibre، نقشه انتخاب موقعیت و نقشه سه‌بعدی.
- `NEXT_PUBLIC_MAP_FALLBACK_TILE_URL` و `NEXT_PUBLIC_MAP_FALLBACK_TILE_ATTRIBUTION` برای نقشه دوبعدی Leaflet.

هر جفت باید هم‌زمان تنظیم شود. پس از چند خطای بارگذاری استایل یا tile، نقشه به provider دوم سوییچ می‌کند. Attribution سرویس پشتیبان باید همیشه قابل‌مشاهده باشد. مقدارهای `NEXT_PUBLIC_*` در زمان Build وارد bundle می‌شوند؛ پس از تغییرشان Redeploy لازم است.

## دسترسی عمومی Docker و Reverse Proxy

سرویس اپ در Compose فقط روی `127.0.0.1` منتشر می‌شود تا مستقیم در اینترنت در دسترس نباشد. Nginx/Caddy یا Reverse Proxy معادل را روی همان میزبان قرار دهید و هدر `X-Forwarded-For` را با IP واقعی client به upstream ارسال کنید. مقدار پیش‌فرض `TRUSTED_PROXY_HOPS=1` برای یک proxy است؛ اگر زنجیره چند hop دارد، تعداد proxyهای واقعاً مورداعتماد را تنظیم کنید. اپ نباید هدرهای forwarding ارسالی مستقیم از اینترنت را بدون proxy مورداعتماد بپذیرد.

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

## ۳. Object storage — Backblaze B2 / R2 / S3

### Backblaze B2 (پیشنهادی — رایگان تا ۱۰GB در ماه)

۱. در [backblaze.com](https://backblaze.com) حساب بسازید و **B2 Cloud
   Storage** را فعال کنید.
۲. یک باکت بسازید (مثلاً `malekano-uploads`) با **Public** visibility —
   یا از قبل با API: `b2_create_bucket` با `bucketType: "allPublic"`.
   > حساب‌های بدون سابقهٔ پرداخت اجازهٔ باکت Public ندارند — یک کارت
   > در Account → Payment Info ثبت کنید (تا ۱۰GB رایگان می‌ماند).
3. **Application Key استاندارد** بسازید (App Keys → Add Application Key):
   - **Master Application Key با S3-Compatible API کار نمی‌کند** —
     حتماً کلید استاندارد (Bucket: `malekano-uploads`، Read and Write).
   - keyID → `STORAGE_ACCESS_KEY`، applicationKey → `STORAGE_SECRET_KEY`
4. مقدارها:
   - `STORAGE_ENDPOINT=https://s3.<region>.backblazeb2.com` (region از
     `b2_authorize_account`، مانند `eu-central-003`)
   - `STORAGE_PUBLIC_URL` لازم نیست — خالی بگذارید.

### سروکردن فایل‌ها — باکت خصوصی + پروکسی داخلی

باکت **Private** بماند (حساب بدون کارت اجازهٔ Public ندارد و نیازی هم
نیست): همهٔ فایل‌ها از مسیر هم‌مبدأ `/api/files/<key>` سرو می‌شوند.

- مسیر پروکسی، خواندن را با اعتبارنامهٔ سرور مجاز می‌کند و بایت‌ها را
  استریم می‌کند — بازدیدکننده هرگز مستقیم به باکت نمی‌رود.
- `S3StorageAdapter.publicUrl()` مسیر نسبی `/api/files/<key>` برمی‌گرداند؛
  `next/image` و سیاست URL مدل سه‌بعدی، مسیر هم‌مبدأ را می‌پذیرند.
- ردیف‌های قدیمی دیتابیس که URL خام باکت ذخیره کرده‌اند، موقع خروجی DTO
  با `toServingUrl()` به شکل پروکسی بازنویسی می‌شوند (`src/lib/file-url.ts`).
- کلید آپلود یکتاست (`<سال>/<timestamp>-<random>.<ext>`)، پس پاسخ با
  `Cache-Control: public, max-age=31536000, immutable` کش می‌شود — این
  قاعده در `next.config.ts` **بعد از** قاعدهٔ no-store برای `/api/*`
  آمده تا برنده شود.
- اگر بعداً باکت Public شد یا CDN جلوی آن نشست، می‌توانید
  `STORAGE_PUBLIC_URL` را به آدرس عمومی بدهید تا پروکسی دور زده شود؛
  فعلاً برای سادگی و امنیت، همیشه پروکسی فعال است.

### Cloudflare R2 یا AWS S3

- R2: `STORAGE_ENDPOINT=https://<accountid>.r2.cloudflarestorage.com`،
  `STORAGE_REGION=auto`، و Public URL باکت.
- S3: endpoint خالی، region واقعی، و bucket policy به‌جای ACL.

> دسترسی عمومی همیشه از تنظیمات خود باکت می‌آید (نه ACL تک‌فایل) —
> درایور عمداً ACL نمی‌فرستد (B2 و R2 آن را رد می‌کنند).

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
| `ADMIN_EMAILS` | `owner@example.com,…` | ایمیل‌هایی که هنگام ثبت‌نام/ورود خودکار «مدیر سیستم» می‌شوند |

> `NEXT_PUBLIC_*` هنگام بیلد داخل باندل کلاینت inline می‌شود —
> تغییرشان نیازمند **Redeploy** است.

۴. **Deploy** بزنید.

### آپلود مدل سه‌بعدی و محدودیت ۴٫۵ مگابایت Vercel

بدنهٔ درخواست توابع سرورلس Vercel تا ~۴٫۵MB است، درحالی‌که سقف GLB
۳۰MB است. آپلود مدل بنابراین سه مسیر دارد (کلاینت خودش انتخاب می‌کند):

1. **مستقیم به انبار** — `POST /api/models/presign` یک URL امضاشدهٔ
   PUT می‌دهد و مرورگر فایل را یک‌جا به باکت می‌فرستد. نیازمند قاعدهٔ
   CORS روی باکت که PUT از دامنهٔ سایت را اجازه دهد.
2. **چانکی (fallback خودکار)** — اگر PUT مستقیم رد شد، فایل به
   بخش‌های ≤۴MB تقسیم و از همان مبدأ (`/api/models/chunks/*`) رد می‌شود؛
   سرور در پایان سرهم، اعتبارسنجی و ذخیره می‌کند. بدون نیاز به CORS.
3. **multipart کلاسیک** — فقط برای درایور محلی (بدون سقف بدنه).

قاعدهٔ CORS اختیاری برای مسیر ۱ (کنسول B2 → Bucket Settings → CORS
Rules، یا R2 → Settings → CORS Policy): اجازهٔ `GET, HEAD, PUT` از
مبدأ سایت + `http://localhost:3000`، هدر `*`، اکسپوز `ETag`.
مسیر تعمیر ادمین: `POST /api/admin/storage-cors` (نشست ادمین یا هدر
`x-repair-token: $CORS_REPAIR_TOKEN`) — با کلید استاندارد B2 معمولاً
«AccessDenied: not entitled» می‌دهد چون قابلیت `writeBuckets` ندارد؛
در آن صورت قاعده را از کنسول (حساب مادر) اضافه کنید.

> **وضعیت فعلی:** کلید `STORAGE_ACCESS_KEY` قابلیت `writeBuckets` ندارد
> (`listAllBucketNames, shareFiles, listFiles, readFiles, deleteFiles,
> writeFiles`) و `b2_update_bucket` هم `401` می‌دهد؛ بنابراین قاعدهٔ
> CORS باید **یک‌بار دستی** در کنسول B2 اضافه شود (باکت
> `malekano-uploads` → Bucket Settings → CORS Rules → Allowed Origins:
> `https://jaview.vercel.app`, `http://localhost:3000` — Allowed
> Methods: `GET, HEAD, PUT` — Allowed Headers: `*` — Expose Headers:
> `ETag`). تا آن زمان مسیر ۲ (چانکی) آپلود مدل را بدون CORS انجام
> می‌دهد.

### سخت‌سازی حساب‌های دمو در پروداکشن (SEC-01 / SEC-17)

`prisma/seed.ts` همهٔ حساب‌های نمایشی را با یک رمز مشترک
(`DEMO_PASSWORD`) می‌سازد. این اسکریپت آن رمز را در پروداکشن می‌کُشد
بدون آنکه محتوای نمایشی دست بخورد:

```bash
# داخل محیط بیلد (که کلیدهای محرمانهٔ پروداکشن را دارد)
node scripts/harden-demo-accounts.mjs            # اجرا
node scripts/harden-demo-accounts.mjs --dry-run  # فقط گزارش
```

اسکریپت برای هر حسابی که هنوز رمز دمو را دارد یک رمز تصادفیِ
ناشناخته می‌سازد، سشن‌ها و توکن‌های بازیابی آن را باطل می‌کند و دو
حساب مشترکِ بی‌محتوا (`agent@example.com`, `user@example.com`) را حذف
می‌کند. اجرای دوباره بی‌اثر است (idempotent).

### Rate Limit توزیع‌شده

در اجرای چندنمونه‌ای (مانند Vercel Functions) محدودکننده حافظه‌ای بین instanceها مشترک نیست. برای فعال‌کردن شمارنده اتمیک مشترک، یک دیتابیس Redis در Upstash بسازید و این دو مقدار را در Environment Variables پروژه تعریف کنید:

- `UPSTASH_REDIS_REST_URL`: آدرس REST دیتابیس.
- `UPSTASH_REDIS_REST_TOKEN`: توکن REST با دسترسی خواندن/نوشتن.

هر دو مقدار باید هم‌زمان تنظیم شوند. اگر فقط یکی تنظیم شود، endpointها fail-closed خواهند شد. اگر هیچ‌کدام تنظیم نشوند، در توسعه از حافظه محلی استفاده می‌شود؛ برای Production چندنمونه‌ای حتماً Redis را فعال کنید.

### ایمیل‌های تراکنشی و بازیابی رمز

در تنظیمات محیط Production دو مقدار زیر را تنظیم کنید و دامنه فرستنده را در Resend تأیید کنید:

- `RESEND_API_KEY`: کلید API سرویس Resend.
- `MAIL_FROM`: فرستنده تأییدشده، مانند `Jaview <no-reply@your-domain.example>`.

بدون این دو مقدار، مسیر بازیابی رمز همچنان پاسخ عمومی می‌دهد اما ایمیل ارسال نمی‌شود؛ در Production توکن استفاده‌نشده نیز نگه‌داری نخواهد شد.

### ساخت اولین مدیر سیستم

ابتدا حساب مالک را با ثبت‌نام عمومی بسازید و مالکیت ایمیل را خارج از این مسیر احراز کنید. سپس اپراتور دارای دسترسی مستقیم دیتابیس فرمان زیر را اجرا کند:

```bash
ADMIN_BOOTSTRAP_EMAIL="owner@example.com" \\
CONFIRM_ADMIN_BOOTSTRAP_EMAIL="owner@example.com" \\
DIRECT_URL="<postgres-direct-url>" npm run admin:promote
```

برای بررسی هدف بدون تغییر دیتابیس، `--dry-run` را به فرمان Node اضافه کنید. ثبت ارتقای مدیر در Activity Log ذخیره می‌شود. متغیر قدیمی `ADMIN_EMAILS` دیگر مسیر اعطای نقش نیست.

## ۵. دامنه

دامنهٔ تولید **`https://jaview.vercel.app`** است (پروژهٔ Vercel از
`malekano` به `jaview` تغییر نام یافته؛ آدرس قدیمی دیگر میزبان سایت
نیست). متغیر `NEXT_PUBLIC_APP_URL` در تنظیمات پروژهٔ Vercel باید
`https://jaview.vercel.app` باشد — چون مقدار `NEXT_PUBLIC_*` هنگام
بیلد در باندل کلاینت inline می‌شود، تغییرش نیازمند **Redeploy** است.
برای دامنهٔ اختصاصی (`jaview.ir`) از Project → Settings → Domains
رکورد `A`/`CNAME` را طبق راهنمای Vercel تنظیم کنید؛ گواهی TLS خودکار
صادر می‌شود. پس از هر تغییر دامنه، قاعدهٔ CORS باکت آپلود را دوباره
اعمال کنید (`npx tsx --env-file=.env scripts/apply-storage-cors.ts`)
تا اوریجین جدید مجاز شود.

## ۶. چک‌لیست بعد از دیپلوی

- [ ] صفحهٔ اصلی و جزئیات آگهی باز می‌شود
- [ ] ورود/ثبت‌نام کار می‌کند (کوکی `jaview_session`)
- [ ] آپلود تصویر → فایل در R2 ذخیره و نمایش داده می‌شود
- [ ] آپلود مدل GLB → بررسی سمت سرور → نمایش سه‌بعدی روی نقشه
- [ ] نقشه ۳بعدی و fallback ۲بعدی (مرورگر بدون WebGL)
- [ ] PWA: manifest و service worker (`jaview-static-v2`)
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
