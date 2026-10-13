# Coverage Matrix — ممیزی جامع ریسپانسیو/PWA

مبنای استخراج: ساختار واقعی `src/app` (Next.js App Router) + رول‌های سیستم
(ADMIN / AGENT / USER / INVESTOR / ARCHITECT / CIVIL_ENGINEER / SURVEYOR).
وضعیت‌ها: ✅ تأییدشده (آزمون اجراشده) · 🔧 اصلاح‌شده در این دور · 🔬 در حال تحلیل · ⏳ در نوبت · 🚫 نامرتبط.

| Route | نقش‌ها | حالت‌های کلیدی | وضعیت | یادداشت |
|---|---|---|---|---|
| `/` | همه/مهمان | loading, empty, offline, long-text | 🔬 | عامل B1 (صفحه اصلی کورش شده — گزارش عامل 1 موجود) |
| `/properties` | همه | filter sheet، sort، pagination موبایل | 🔬 | گزارش قبلی عامل ۱: select clamp، chip targets |
| `/properties/[slug]` | همه | gallery، contact bar پایین، lightbox | 🔬 | P1 شناخته‌شده: lightbox 0×0 |
| `/agents` + `/agents/[id]` | همه | کارت‌ها، خالی | 🔬 | |
| `/map` | همه | drawer موبایل، picker 425-شهر | 🔬 | کشکرهای طولانی/کلیک‌پذیری |
| `/map3d` | همه | نقشه سه‌بعدی | 🔬 | |
| `/services/*` (۴+۱) | همه | متن طولانی | 🔬 | |
| `/about`,`/contact`,`/credits`,`/privacy`,`/rules`,`/terms` | همه | statique | 🔬 | |
| `/login`,`/register`,`/forgot-password`,`/reset-password` | مهمان | validation، OTP، خطا | 🔬 | ثبت‌نام: select نوع حساب |
| `/dashboard` + …/properties | کاربر+ | جدول/کارت موبایل | 🔬 | |
| `/dashboard/properties/new` + `[slug]/edit` | سازنده | ویزارد ۸ مرحله‌ای | 🔬 | فلو+نقشه+مدل |
| `/dashboard/favorites` | کاربر+ | حذف/خالی | 🔬 | |
| `/dashboard/messages` + `[id]` | کاربر+ | ترد/ورودی | 🔬 | |
| `/dashboard/profile`,`/settings` | کاربر+ | فرم/آپلود | 🔬 | |
| `/admin`,`/users`,`/properties`,`/reports`,`/regions`,`/categories`,`/settings`,`/activity`,`/messages` | ADMIN | جدول/فیلتر/نمودار | 🔬 | |
| `/offline` | همه | صفحه آفلاین | 🔬 | |

## باگ‌های اصلاحی این دور (Issue Ledger)

| ID | مسیر | شرح | شدت | وضعیت |
|---|---|---|---|---|
| R1 | /properties/[slug] | لایت‌باکس گالری تصویر را 0×0 نشان می‌داد (fill در کانتینر بدون ابعاد) | P1 | ✅ تأییدشده |
| R2 | همه سلکت‌ها | SelectContent بدون max-height → روی لیست‌های بلند (425 شهر) لیست بیرون می‌زد | P1 | ✅ تأییدشده |
| R3 | /properties فیلتر | سطرهای چک‌باکس ~20px و چیپ‌های قیمت ~24px (زیر ۴۴px لمسی) | P2 | ✅ تأییدشده |
| R4 | صفحه‌بندی | لینک‌ها ۳۶×۳۶ → موبایل ۴۴px | P2 | ✅ تأییدشده |
| R5 | /properties/[slug] | نوار تماس ثابت پایین، محتوای فوتر را روی موبایل می‌پوشاند | P2 | ✅ تأییدشده |
| R6 | فرم‌ها | فونت ورودی ۱۴px → زوم خودکار iOS؛ به ۱۶px در لمس | P2 | ✅ تأییدشده |
| R7 | فیلتر موبایل | عنوان Sheet «منو» بود به‌جای «فیلترها» | P3 | ✅ تأییدشده |
| R8 | لایت‌باکس | دکمه‌های بستن/پیمایش ۳۶px → ۴۴px | P3 | ✅ تأییدشده |

| W-1 | /dashboard/properties/new | ژستِ «مرحله بعد» در گام ۶ فرم را submit می‌شلیکید (سواپ دکمه زیر نشانگر + implicit activation) | P0 | ✅ نوع submit حذف؛ ژست مسلح به pointerdown + requestSubmit؛ ژست داوطلبانه ثبت می‌کند |
| D-1 | /dashboard/* | سرریز افقی در ۳۲۰px از نوار داشبورد پایین (min-width:flex min content) | P1 | ✅ min-w-0 + truncate — scrollWidth=0 |
| M-1 | /map | Attribution زیر سینی مکان‌ها | P2 | ✅ گوشی/دسکتاپ CLEAR روی سه عرض |
| M-2 | /map3d | مینی‌کارت ملک روی نوار ابزار | P2 | ✅ کارت بالای نوار dock شد (bottom-40) |
| W-2 | ویزارد گام ۵ | دکمه‌های گالری ۳۲px | P2 | ✅ ۴۴px |
| P-1 | /properties/[slug] | نوار تماس ثابت روی فوتر | P2 | ✅ sticky در جریان سند، همیشه زیر فوتر‌قرار |
| B2-tap | auth + ویزارد | دکمه اصلی ۴۰px، استپر ۳۲px بدون عنوان موبایل | P2 | ✅ h-12 + size-11 + «مرحله X از ۸» موبایل |
