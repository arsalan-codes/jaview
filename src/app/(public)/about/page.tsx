import type { Metadata } from "next";

import { ContentPage } from "@/components/layout/content-page";
import { site } from "@/config/site";

export const metadata: Metadata = {
  title: "درباره ما",
  description: site.description,
};

export default function AboutPage() {
  return (
    <ContentPage title="درباره ما" subtitle={site.tagline}>
      <p>
        {site.name} بزرگترین پلتفرم ملکی ایرانی است که با هدف
        ساده‌سازی خرید، فروش و اجاره ملک، آگهی‌های واقعی و
        معتبر از سراسر کشور را در یک مکان گرد آورده است.
      </p>
      <p>
        ما باور داریم که پیدا کردن خانه رویایی باید تجربه‌ای
        ساد، شفاف و بدون دردسر باشد. به همین دلیل، تمام آگهی‌ها
        توسط تیم ما بررسی و تأیید می‌شوند و مشاوران مجرب
        املاک در تمام مراحل معامله همراه شما هستند.
      </p>
      <h2 className="pt-4 text-base font-extrabold text-foreground">
        چرا {site.name}؟
      </h2>
      <ul className="list-disc space-y-2 pe-6">
        <li>آگهی‌های واقعی و تأییدشده از مشاوران معتبر</li>
        <li>جستجوی پیشرفته با فیلترهای دقیق موقعیت و قیمت</li>
        <li>نمایش روی نقشه و اطلاعات کامل هر ملک</li>
        <li>مشاوره رایگان توسط متخصصان املاک</li>
        <li>امکان ذخیره آگهی‌ها و دریافت اطلاعیه‌ها</li>
      </ul>
      <h2 className="pt-4 text-base font-extrabold text-foreground">
        مأموریت ما
      </h2>
      <p>
        ایجاد بزرگترین و معتبرترین بازار آنلاین ملک در ایران،
        با رعایت کامل حقوق کاربران و شفافیت کامل در معاملات.
      </p>
    </ContentPage>
  );
}
