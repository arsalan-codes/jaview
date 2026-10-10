import type { Metadata } from "next";

import { ContentPage } from "@/components/layout/content-page";
import { site } from "@/config/site";
import { pageMetadata } from "@/lib/metadata";

export const metadata: Metadata = pageMetadata({
  path: "/about",
  title: "درباره ما",
  description:
    "ملکانو سامانهٔ تخصصی خرید، فروش و اجارهٔ املاک است؛ با هدف بازاری ساده، شفاف و قابل‌اعتماد.",
});

export default function AboutPage() {
  return (
    <ContentPage
      eyebrow="معرفی سامانه"
      title="درباره ما"
      subtitle={site.tagline}
    >
      <p>
        {site.name} سامانهٔ تخصصی خرید، فروش و اجارهٔ املاک است؛ آگهی‌های
        بازبینی‌شدهٔ سراسر کشور را در یک سامانهٔ واحد گرد هم می‌آورد.
      </p>
      <p>
        هدف ما این است که یافتن مسکن تجربه‌ای ساده، شفاف و قابل‌اعتماد
        باشد. از این رو، همهٔ آگهی‌ها پیش از انتشار توسط تیم بازبینی
        بررسی می‌شوند و مشاوران معتبر املاک در تمام مراحل معامله همراه
        شما هستند.
      </p>
      <h2 className="pt-4 text-base font-extrabold text-foreground">
        چرا {site.name}؟
      </h2>
      <ul className="list-disc space-y-2 pe-6">
        <li>آگهی‌های بازبینی‌شده از مشاوران معتبر املاک</li>
        <li>جست‌وجوی پیشرفته با فیلترهای دقیق موقعیت، متراژ و قیمت</li>
        <li>نمایش موقعیت ملک روی نقشه و نقشهٔ سه‌بعدی ساختمان‌ها</li>
        <li>گفت‌وگوی مستقیم با مشاوران</li>
        <li>ذخیرهٔ آگهی‌های مورد علاقه و دریافت اعلان آگهی‌های تازه</li>
      </ul>
      <h2 className="pt-4 text-base font-extrabold text-foreground">
        مأموریت ما
      </h2>
      <p>
        مأموریت ما ایجاد بازاری آنلاین برای املاک است که در آن حقوق
        کاربران و صحت اطلاعات در هر معامله رعایت شود.
      </p>
    </ContentPage>
  );
}
