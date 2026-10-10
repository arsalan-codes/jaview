import type { Metadata } from "next";

import { ContentPage } from "@/components/layout/content-page";
import { site } from "@/config/site";

export const metadata: Metadata = {
  title: "درباره ما",
  description: site.description,
};

export default function AboutPage() {
  return (
    <ContentPage
      eyebrow="معرفی پلتفرم"
      title="درباره ما"
      subtitle={site.tagline}
    >
      <p>
        {site.name} سامانهٔ تخصصی خرید، فروش و اجارهٔ املاک است؛ آگهی‌های
        بازبینی‌شدهٔ سراسر کشور را در یک محیط واحد گرد هم می‌آورد.
      </p>
      <p>
        هدف ما آن است که یافتن مسکن، تجربه‌ای ساده، شفاف و قابل‌اعتماد باشد.
        از همین رو، تمام آگهی‌ها پیش از انتشار توسط تیم بازبینی بررسی
        می‌شوند و مشاوران معتبر املاک در تمام مراحل معامله همراه شما هستند.
      </p>
      <h2 className="pt-4 text-base font-extrabold text-foreground">
        چرا {site.name}؟
      </h2>
      <ul className="list-disc space-y-2 pe-6">
        <li>آگهی‌های بازبینی‌شده از مشاوران معتبر املاک</li>
        <li>جست‌وجوی پیشرفته با فیلترهای دقیق موقعیت، متراژ و قیمت</li>
        <li>نمایش موقعیت ملک روی نقشه و نقشهٔ سه‌بعدی ساختمان‌ها</li>
        <li>گفت‌وگوی مستقیم با مشاوران، بدون واسطه</li>
        <li>ذخیرهٔ آگهی‌های موردعلاقه و دریافت اطلاع‌رسانی آگهی تازه</li>
      </ul>
      <h2 className="pt-4 text-base font-extrabold text-foreground">
        مأموریت ما
      </h2>
      <p>
        ایجاد معتبرترین و شفاف‌ترین بازار آنلاین املاک در ایران، با رعایت
        کامل حقوق کاربران و صحت اطلاعات در هر معامله.
      </p>
    </ContentPage>
  );
}
