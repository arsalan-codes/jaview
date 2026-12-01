# Jaview — Bugfix & Hardening Register

این سند مرجع پیگیری یافته‌های بازبینی کد است. «رفع در شاخه» به معنی ثبت کد و تست در GitHub است؛ اجرای موفق CI، دیپلوی و Merge وضعیت‌های جداگانه هستند.

مبنای بررسی: `main` در commit `6779389d871db081044b1f8614d33875a8d2840b`.
شاخه اصلاحات: `fix/security-and-stability-2026-11`.

## P0 — امنیت و صحت داده

| شناسه | مسئله | اصلاح / فایل‌ها | وضعیت |
|---|---|---|---|
| SEC-01 | تأیید آپلود مستقیم با کلید عمومی و امکان حذف فایل دیگران | توکن HMAC کوتاه‌عمر با مالک/کلید/نام/اندازه، رد پیش از Storage، عدم حذف کلید ثبت‌شده؛ `model-upload-token.ts`, `model.service.ts`, API | رفع در شاخه + تست واحد |
| SEC-02 | دسترسی نشست‌های حساب PENDING و معتبرماندن نشست پس از تغییر وضعیت | فقط حساب ACTIVE پذیرفته می‌شود؛ نشست‌های PENDING/DISABLED لغو می‌شوند؛ `auth.ts`, `rbac.ts`, `auth.service.ts` | رفع در شاخه + تست RBAC |
| SEC-03 | اعطای ADMIN از طریق متغیر ADMIN_EMAILS در ثبت‌نام/ورود عمومی | حذف مسیر HTTP و تعریف CLI اپراتوری با تأیید دوگانه ایمیل؛ `promote-admin.mjs` | رفع در شاخه |
| SEC-04 | شمارش کمتر مثلث‌های TRIANGLE_STRIP و TRIANGLE_FAN | شمارش indexCount/vertexCount منهای دو؛ `gltf/validate.ts` | رفع در شاخه + تست رگرسیون |
| SEC-05 | احتمال بازگشت passwordHash و فیلدهای احراز هویت از سرویس تغییر نقش/وضعیت | محدودکردن خروجی به فیلدهای عمومی کاربر؛ `admin.service.ts` | رفع در شاخه |
| SEC-06 | بازیابی رمز در Production لینک ایمیل ارسال نمی‌کند و توکن‌ها با bcrypt اسکن می‌شدند | ارسال از طریق Resend، ذخیره SHA-256 و مصرف اتمیک تک‌بار؛ `email.ts`, `auth.service.ts` | رفع در شاخه + تست mailer |
| SEC-07 | Rate Limit حافظه‌ای بین Function Instanceها مشترک نیست و تعدادی endpoint عملیات async را بدون await فراخوانی می‌کردند | Upstash با Lua اتمیک؛ تمام endpointهای auth، upload/model و CSP اکنون پیش از ادامه درخواست limiter را await می‌کنند | رفع در شاخه؛ کلیدهای Upstash در Production هنوز لازم‌اند |
| SEC-08 | CSP فقط در حالت Report-Only | collector گزارش CSP اصلاح شده؛ مرحله بعد nonce/hash و انتقال کنترل‌شده به CSP اجرایی است | باز؛ نیازمند آزمون سازگاری و بررسی هزینه dynamic rendering |
| SEC-09 | عنوان آگهی کاربر در Leaflet Popup بدون escaping به HTML تزریق می‌شد | استفاده از DOM node و `textContent` به‌جای رشته HTML؛ `map-view.tsx` | رفع در شاخه |
| SEC-10 | URL امضاشده PUT پس از تأیید همچنان می‌توانست محتوای کلید دائمی مدل را تغییر دهد و تأیید فایل بزرگ می‌توانست حافظه را پر کند | جداسازی staging/final key، metadata قبل از خواندن و Range حداکثر size+1 برای جلوگیری از دانلود بدون سقف؛ `model.service.ts`, `model-upload-token.ts`, `storage.ts` | رفع در شاخه + تست توکن/Range |
| SEC-11 | ارسال انبوه پیام و ساخت گفتگوی متعدد بدون محدودیت per-user | Rate Limit مشترک روی POST پیام و ایجاد گفتگو، پیش از نوشتن DB | رفع در شاخه؛ کلید Upstash در Production لازم است |
| SEC-12 | تغییر هم‌زمان نقش/وضعیت یا حذف چند مدیر می‌توانست آخرین مدیر فعال را حذف کند | قفل تراکنشی PostgreSQL مشترک برای role/status/delete و تست رگرسیون؛ `admin.service.ts`, `admin-service.test.ts` | رفع در شاخه + CI کامل موفق |
| SEC-13 | CSP report collector قالب‌های رایج مرورگر را درست parse نمی‌کرد و بدنه بدون سقف خوانده می‌شد | پشتیبانی از legacy و Reporting API، سقف ۸KiB، حذف query/payload حساس و تست parser؛ `csp-report.ts`, route | رفع در شاخه + تست واحد |
| SEC-14 | چند endpoint نوشتن دادهٔ کاربر/مدیر بدون محدودیت per-user بودند | محدودیت Upstash مستقل برای تغییر رمز، پروفایل، علاقه‌مندی، اعلان، آگهی، جای‌گذاری سه‌بعدی، ساختمان ذخیره‌شده، مدیریت دسته/کاربر/آگهی، تعمیر CORS و حذف asset مدل | رفع در شاخه + CI کامل موفق |

| DEP-01 | npm audit در Next/Prisma/Zod/Vitest و وابستگی Effect هشدارهای Critical/High نشان می‌داد | ارتقای Next 16.4.6، Prisma 7.10.1، Zod 4.6.7، Vitest 5.1.2؛ override محدود برای @prisma/config → effect 3.22.1؛ lockfile از npm بازتولید شد | audit all و production: صفر هشدار + CI کامل موفق |

## P1 — استقرار و پایداری

| شناسه | مسئله | اصلاح پیشنهادی | وضعیت |
|---|---|---|---|
| OPS-01 | Migration در Docker Build اجرا می‌شود، درحالی‌که DB زمان Build در دسترس نیست | Build بدون اتصال DB؛ سرویس `migrate` پس از healthcheck دیتابیس | رفع در شاخه + Docker build CI موفق |
| OPS-02 | Docker Compose مقادیر پیش‌فرض ضعیف و انتشار پورت دیتابیس/اپ دارد و IP client مبهم است | الزام Secret، bind دیتابیس و اپ به loopback و اعتماد به یک Reverse Proxy مشخص | رفع در شاخه + Compose config و image builds موفق |
| MAP-01 | LocationPicker در شکست Style مسیر Retry/خطا ندارد | Retry با backoff، پیام فارسی، تلاش مجدد دستی و استفاده از style پشتیبان در صورت تنظیم | رفع کد؛ شبیه‌سازی قطعی provider در مرورگر باقی است |
| FILE-01 | فایل‌ها از File Proxy می‌گذرند و Range/CDN برای فایل‌های حجیم کامل نیست | HEAD بدون body، Range تک‌بازه‌ای و stream بازه‌ای در Local و S3/R2؛ CDN عمومی با `STORAGE_PUBLIC_URL` قابل‌تنظیم است | Range تک‌بازه‌ای و چندبازه‌ای با stream و HEAD؛ مدل‌های 3D منتشرنشده فقط با HMAC token وابسته به owner/key یا نشست owner/admin و با cache خصوصی/no-store تحویل می‌شوند؛ مدل متصل به آگهی منتشرشده عمومی است؛ مدل‌ها همیشه از proxy عبور می‌کنند حتی اگر CDN عمومی تنظیم شده باشد |
| FILE-02 | بررسی مسیر Local Storage با `startsWith(root)` مسیرهای sibling-prefix را به‌درستی رد نمی‌کرد | استفاده از `path.relative` و یک guard مشترک در read/readBuffer/write/delete؛ تست sibling traversal | رفع در شاخه + تست واحد |
| MAP-02 | نبود Tile Provider پشتیبان در شبکه ناپایدار | fallback قابل‌تنظیم style/tile با Attribution؛ سوییچ پس از چند خطا در MapLibre و Leaflet | رفع کد؛ provider دوم در Production باید تنظیم شود و outage تست شود |

## P2 — منطق و عملکرد

| شناسه | مسئله | اصلاح / فایل‌ها | وضعیت |
|---|---|---|---|
| AGENT-01 | ثبت‌نام با نقش AGENT بدون ساخت AgentProfile انجام می‌شد و تأیید پروفایل مسیر مدیریتی نداشت | ساخت پروفایل خالی/تأییدنشده هنگام ثبت‌نام یا تغییر نقش، تکمیل اطلاعات در داشبورد و تأیید/لغو تأیید توسط مدیر فعال؛ دایرکتوری فقط مشاوران فعال و تأییدشده را نمایش می‌دهد | رفع در شاخه + CI کامل موفق |
| MSG-01 | تاریخچه پیام با سقف ثابت و polling تمام پنجره پیام‌ها | cursor pagination قبل/بعد، بارگذاری پیام‌های قدیمی‌تر و polling فقط بعد از آخرین شناسه؛ `message.service.ts`, API و ChatRoom | رفع در شاخه + CI کامل موفق |
| MSG-02 | نادیده‌گرفتن propertyId در یافتن گفت‌وگوی قبلی | محدودکردن جست‌وجوی مکالمه به همان propertyId یا null | رفع در شاخه |
| MSG-03 | badge پیام‌ها تعداد کل پیام‌های طرف مقابل را unread نشان می‌داد | شمارش فقط پیام‌های ورودی بعد از `ConversationParticipant.lastReadAt`؛ `message.service.ts` | رفع در شاخه + تست واحد |
| GEO-01 | مبالغ در برنامه تومان‌اند اما Structured Data مقدار خام را IRR معرفی می‌کرد | تبدیل دقیق رشته‌ای تومان به ریال فقط در Schema.org؛ `format.ts`, صفحه جزئیات و توضیح schema | رفع در شاخه + تست واحد |
| SEARCH-01 | contains روی چند ستون متنی بدون شاخص متن مناسب | افزونه pg_trgm و شاخص GIN برای عنوان/توضیحات/نشانی و نام محدوده‌ها؛ جست‌وجوی ILIKE حفظ شده | رفع در شاخه؛ Query Plan در داده واقعی هنوز بررسی شود |
| AUDIT-01 | ثبت APPROVE برای عملیات ARCHIVE/PUBLISH | نگاشت مجزای enumهای ARCHIVE_PROPERTY و PUBLISH_PROPERTY | رفع در شاخه |
| STORAGE-01 | رفتار STORAGE_PUBLIC_URL با متن مستندات هماهنگ نیست | تولید URL از base URL تنظیم‌شده؛ در باکت خصوصی حفظ file proxy؛ `storage.ts`, `file-url.ts` | رفع در شاخه + تست واحد |
| PERF-01 | polling دیتابیس برای هر اتصال SSE | PostgreSQL `LISTEN/NOTIFY` با یک اتصال direct مشترک در هر Node process؛ trigger روی درج/خوانده‌شدن اعلان فقط userId را منتشر می‌کند؛ polling تطبیقی ۱۲۰ ثانیه‌ای به‌عنوان fallback و ۳۰ ثانیه در نبود اتصال Pub/Sub | پیاده‌سازی در این commit؛ CI و تنظیم direct connection لازم است |

## موارد باقی‌مانده

1. **SEC-08 / CSP اجرایی:** CSP هنوز Report-Only است. قبل از enforce باید nonce/hash با MapLibre و PWA و هزینه dynamic rendering بررسی شود؛ این تغییر عمداً بدون آزمون مرورگری فعال نمی‌شود.
2. **تنظیمات Production:** کلیدهای واقعی Upstash و Resend، provider پشتیبان نقشه و اتصال direct PostgreSQL برای اعلان‌ها باید در محیط Production تنظیم شوند. این مخزن secrets محیط را تغییر نمی‌دهد.
3. **FILE-01:** اصلاح ذخیره‌سازی محلی و بازنویسی مسیر قدیمی `/uploads/*.glb` در شاخه اضافه شده است؛ آزمون CI نهایی باید تأیید کند. مدل‌های محلی قدیمی از public directory فقط از طریق پراکسی و پس از بررسی مالکیت خوانده می‌شوند.
4. **SEARCH-01:** Query Plan باید روی دادهٔ واقعی و با حجم نزدیک Production بررسی شود.

## ثبت پیاده‌سازی

- Commitهای قبلی و اصلاحات امنیتی در تاریخچه شاخه موجودند.
- CI شماره ۸۴ روی commit `67aea8481026a0d272fbd4e18e99b49999cfe96a` با موفقیت کامل تمام شد: ۳۱ فایل تست، ۳۴۴ تست واحد، ۳۶ تست E2E، Next build، Compose validation و هر دو Docker production target.
- npm audit در همان CI برای کل وابستگی‌ها و وابستگی‌های Production هر دو صفر آسیب‌پذیری گزارش کرد.
- CI شماره ۸۵ روی commit مستندات `759bd50fab1ba0cc4dee4e87adfd8d55bd0a4ee6` نیز موفق شد.
- Pub/Sub از اتصال direct PostgreSQL استفاده می‌کند؛ `NOTIFICATION_PUBSUB_DATABASE_URL` اختیاری است و در صورت نبود به `DIRECT_URL` برمی‌گردد.
- URL مدل‌های 3D با HMAC یک‌ساعته به کلید و مالک قفل شده‌اند؛ `FILE_PROXY_SECRET` مستقل اختیاری است و در نبود از `AUTH_SECRET` استفاده می‌شود.
- در Local/Docker، فایل‌های مدل جدید به volume مستقل خارج از `public/` می‌روند؛ برای مدل‌های قدیمی، fallback خواندن legacy در Storage فقط از مسیر API مجازشده باقی می‌ماند.
- Production deploy انجام نشده است.
