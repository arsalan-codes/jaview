# راهنمای PWA — ملکانو

## اجزا
- `src/app/manifest.ts` — id `"/"`, start/scope `"/"`, display `standalone`, dir `rtl`, lang `fa`، رنگ‌های تم، آیکون‌ها 192/512 (any) + `icon-512-maskable.png` (purpose=`maskable`، محتوا در ناحیهٔ امن ۸۰٪).
- `public/sw.js` — Service Worker دستی، فقط در production ثبت می‌شود (`src/components/providers/service-worker-registrar.tsx`).
- `src/app/offline/` — fallback آفلاین (precache + auto-reload روی رخداد `online`).
- `src/components/providers/install-prompt.tsx` — بنر نصب: رویداد `beforeinstallprompt` (Chromium/Android) یا راهنمای Share→«Add to Home Screen» برای iOS؛ ردشدن در localStorage ذخیره می‌شود؛ در حالت standalone نمایش داده نمی‌شود.

## سیاست کش (جدول معیار)
| منبع | سیاست | علت |
|---|---|---|
| `/_next/static`، `/uploads`، پسوندهای رسانه/فونت | Cache-first + سقف LRU=۶۰ رکورد | نام‌ها fingerprinted/immutable (`Cache-Control: public, max-age=31536000, immutable` از next.config) |
| ناوبری HTML عمومی | Network-first → کش → `/offline` | تازگی اولویت دارد؛ آفلاین صفحهٔ کش‌شده/branded fallback |
| `/api/*` | هرگز کش نمی‌شود (network-only) | داده/لاگین/پرداخت همیشه تازه |
| `/dashboard`،`/admin`، صفحات auth | هرگز کش نمی‌شود (network-only) | صفحهٔ شخصی هرگز عمومی نیست |
| پاسخ با `Cache-Control: no-store|no-cache|private` | عبور | نیت سرور محترم شمرده می‌شود |

## خروج و نشت داده
`logout()` (src/lib/auth-client.ts) علاوه بر فراخوانی API، کش‌های `malekano-runtime-*` را حذف می‌کند تا صفحهٔ شخصی حساب قبلی آفلاین برنگردد. فقط کش‌های prefix `malekano-` این برنامه دستکاری می‌شوند.

## چرخهٔ به‌روزرسانی
`VERSION` در sw.js نسخه‌بندی کش‌هاست؛ در activate فقط کش‌های `malekano-*` قدیمی حذف می‌شوند. `skipWaiting` + `clients.claim` فعال‌اند؛ HTML همیشه network-first است پس نسخهٔ جدید سریع تحویل می‌شود. **آزمون مورد انتظار هر انتشار:** نصب، آفلاین (صفحهٔ عمومی + فالبک)، خروج آفلاین، رفرش، و تب دوم با نسخهٔ جدید.

## آزمون واقعی اجراشده
- رجیستر SW در بیلد production ✓ (Playwright: `serviceWorker.getRegistration()` فعال).
- داشبورد قبل/بعد از logout روی عدم‌کش بررسی شد؛ صفحهٔ داشبورد در caches.keys وجود ندارد ✓ و آفلاین بعد از خروج، محتوای شخصی نمایش نداد ✓.
- صفحهٔ عمومی `/` آفلاین از کش برخاست ✓.

## محدودیت‌ها
- iOS رویداد `beforeinstallprompt` ندارد — بنر نصب روی iOS فقط راهنمای Share است.
- تست روی دستگاه فیزیکی (iPhone واقعی) انجام نشده — فقط emulation مرورگر.
- Push/Background Sync عمداً اجرا نشده (بدون نیاز محصولی).
