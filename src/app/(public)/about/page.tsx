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
        {site.name} پلتفرم ملکی برای ساده‌سازی خرید، فروش و اجاره ملک است؛
        آگهی‌های بازبینی‌شده از سراسر کشور را در یک مکان گرد هم می‌آورد.
      </p>
      <p>
        ما باور داریم که پیدا کردن خانه رویایی باید تجربه‌ای
        ساده، شفاف و بدون دردسر باشد. به همین دلیل، تمام آگهی‌ها
        پیش از انتشار توسط تیم ما بررسی می‌شوند و مشاوران مجرب
        املاک در تمام مراحل معامله همراه شما هستند.
      </p>
      <h2 className="pt-4 text-base font-extrabold text-foreground">
        چرا {site.name}؟
      </h2>
      <ul className="list-disc space-y-2 pe-6">
        <li>آگهی‌های بازبینی‌شده از مشاوران معتبر</li>
        <li>جستجوی پیشرفته با فیلترهای دقیق موقعیت و قیمت</li>
        <li>نمایش روی نقشه و نقشه سه‌بعدی ساختمان‌ها</li>
        <li>گفتگوی مستقیم با مشاوران املاک</li>
        <li>امکان ذخیره آگهی‌ها و دریافت اطلاعیه‌ها</li>
      </ul>
      <h2 className="pt-4 text-base font-extrabold text-foreground">
        مأموریت ما
      </h2>
      <p>
        ساختن معتبرترین و شفاف‌ترین بازار آنلاین ملک در ایران،
        با رعایت کامل حقوق کاربران و صحت اطلاعات در هر معامله.
      </p>
    </ContentPage>
  );
}
