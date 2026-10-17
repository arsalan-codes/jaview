# راهنمای PWA — جاویو

## اجزا
- `src/app/manifest.ts` — id `"/"`, start/scope `"/"`, display `standalone`, dir `rtl`, lang `fa`، رنگ‌های تم، آیکون‌ها 192 (any، نشان «ب») + `splash-512.png` (any، تایل وردمارک برای اسپلش بومی) + `icon-512-maskable.png` (purpose=`maskable`، محتوا در ناحیهٔ امن ۸۰٪).
- `public/sw.js` — Service Worker دستی، فقط در production ثبت می‌شود (`src/components/providers/service-worker-registrar.tsx`).
- `src/app/offline/` — fallback آفلاین (precache + auto-reload روی رخداد `online`).
- `src/components/providers/install-prompt.tsx` — بنر نصب: رویداد `beforeinstallprompt` (Chromium/Android) یا راهنمای Share→«Add to Home Screen» برای iOS؛ ردشدن در localStorage ذخیره می‌شود؛ در حالت standalone نمایش داده نمی‌شود.
- `src/components/pwa/splash-gate.tsx` + `public/pwa-start.html` — صفحهٔ ورودی PWA: در هر cold-start حالت standalone، لوگوموشن کالیگرافی جاویو (کپی بایت‌به‌بایت فایل کاربر + پل `postMessage` پایان) تمام‌صفحه پخش می‌شود و بعد محو می‌گردد. فقط standalone (یا iOS `navigator.standalone`)؛ هر ناوبری درون‌برنامه‌ای تکرارش نمی‌کند (نگهبان `sessionStorage`)؛ با `prefers-reduced-motion` کلاً رد می‌شود؛ `?splash=1` پیش‌نمایش اجباری در هر محیطی می‌دهد (فلگ سشن را نمی‌نویسد). تم به‌صورت زنده از اپ به هنر پل می‌شود (`jaview:theme-change`)؛ پایان انیمیشن یا تایمر سخت ۸.۷ ثانیه‌ای اورلی را برمی‌دارد؛ اسکرول هنگام پخش قفل است. `/pwa-start.html` در precache سواورکر است تا آفلاین هم پخش شود؛ `background_color` مانیفست به `#101F2A` (پس‌زمینهٔ هنر) تغییر کرد تا اسپلش بومی کروم بی‌درز به موشن برسد؛ آیکون ۵۱۲ِ `any` هم `splash-512.png` شد — تایل وردمارک سفید روی همان سرمه‌ای — تا خودِ اسپلش بومی اندروید (لایهٔ سیستمی که از مانیفست ساخته می‌شود) به‌جای نشان «ب»، وردمارک را نشان دهد؛ نشان «ب» آیکون لانچر (maskable) و فاوآیکون‌ها می‌ماند. چون وب‌اپک اندروید اسپلش را موقع نصب «پخته» می‌کند، نصب‌های قبلی این تغییر را پس از چرخهٔ به‌روزرسانی WebAPK کروم (بازکردن اپ؛ معمولاً ظرف ~یک روز) یا با نصب دوباره می‌گیرند. اجرای موشن برای نرمی روی کامپوزیتور است: جابه‌جایی گروه‌های وردمارک با ترنسفورم‌های CSS (نه اتریبیوت SVG)، نوشتن DOM فقط هنگام تغییر مقدار (نگهبان هر فریم — گروه فیلترشدهٔ چراغ‌ها بیرون از پنجرهٔ روشن‌شدن دوباره رستر نمی‌شود)، نواحی فیلتر بلور تنگ‌شده (`userSpaceOnUse`)، و `will-change` فقط هنگام پخش؛ SplashGate هم واچ‌داگ بارگذاری ۱٫۸ ثانیه‌ای دارد تا شروع سرد آفلاین به‌جای صفحهٔ خالی سرمه‌ای سریع محو شود.

## سیاست کش (جدول معیار)
| منبع | سیاست | علت |
|---|---|---|
| `/_next/static`، `/uploads`، پسوندهای رسانه/فونت | Cache-first + سقف LRU=۶۰ رکورد | نام‌ها fingerprinted/immutable (`Cache-Control: public, max-age=31536000, immutable` از next.config) |
| ناوبری HTML عمومی | Network-first → کش → `/offline` | تازگی اولویت دارد؛ آفلاین صفحهٔ کش‌شده/branded fallback |
| `/api/*` | هرگز کش نمی‌شود (network-only) | داده/لاگین/پرداخت همیشه تازه |
| `/dashboard`،`/admin`، صفحات auth | هرگز کش نمی‌شود (network-only) | صفحهٔ شخصی هرگز عمومی نیست |
| پاسخ با `Cache-Control: no-store|no-cache|private` | عبور | نیت سرور محترم شمرده می‌شود |

## خروج و نشت داده
`logout()` (src/lib/auth-client.ts) علاوه بر فراخوانی API، کش‌های `jaview-runtime-*` را حذف می‌کند تا صفحهٔ شخصی حساب قبلی آفلاین برنگردد. فقط کش‌های prefix `jaview-` این برنامه دستکاری می‌شوند.

## چرخهٔ به‌روزرسانی
`VERSION` در sw.js نسخه‌بندی کش‌هاست؛ در activate فقط کش‌های `jaview-*` قدیمی حذف می‌شوند. `skipWaiting` + `clients.claim` فعال‌اند؛ HTML همیشه network-first است پس نسخهٔ جدید سریع تحویل می‌شود. **آزمون مورد انتظار هر انتشار:** نصب، آفلاین (صفحهٔ عمومی + فالبک)، خروج آفلاین، رفرش، و تب دوم با نسخهٔ جدید.

## آزمون واقعی اجراشده
- رجیستر SW در بیلد production ✓ (Playwright: `serviceWorker.getRegistration()` فعال).
- داشبورد قبل/بعد از logout روی عدم‌کش بررسی شد؛ صفحهٔ داشبورد در caches.keys وجود ندارد ✓ و آفلاین بعد از خروج، محتوای شخصی نمایش نداد ✓.
- صفحهٔ عمومی `/` آفلاین از کش برخاست ✓.

## محدودیت‌ها
- iOS رویداد `beforeinstallprompt` ندارد — بنر نصب روی iOS فقط راهنمای Share است.
- تست روی دستگاه فیزیکی (iPhone واقعی) انجام نشده — فقط emulation مرورگر.
- Push/Background Sync عمداً اجرا نشده (بدون نیاز محصولی).
