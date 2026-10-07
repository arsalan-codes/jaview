import type { Metadata } from "next";

import { ContentPage } from "@/components/layout/content-page";
import { site } from "@/config/site";

export const metadata: Metadata = {
  title: "تماس با ما",
  description: "اطلاعات تماس با تیم پشتیبانی املاک پلاس پلاس.",
};

export default function ContactPage() {
  return (
    <ContentPage
      eyebrow="پشتیبانی"
      title="تماس با ما"
      subtitle="ما همیشه در خدمت شما هستیم"
    >
      <p>
        برای پاسخگویی به سؤالات، پیشنهادات و گزارش مشکلات،
        از طریق روش‌های زیر با ما در ارتباط باشید.
      </p>
      <dl className="space-y-4 pt-2">
        <div className="rounded-card border border-border-soft bg-surface p-4 shadow-card">
          <dt className="text-sm font-bold text-foreground">
            تلفن پشتیبانی
          </dt>
          <dd className="mt-1 text-sm text-muted" dir="ltr">
            {site.phone}
          </dd>
        </div>
        <div className="rounded-card border border-border-soft bg-surface p-4 shadow-card">
          <dt className="text-sm font-bold text-foreground">
            ایمیل
          </dt>
          <dd className="mt-1 text-sm text-muted" dir="ltr">
            {site.email}
          </dd>
        </div>
        <div className="rounded-card border border-border-soft bg-surface p-4 shadow-card">
          <dt className="text-sm font-bold text-foreground">
            آدرس دفتر مرکزی
          </dt>
          <dd className="mt-1 text-sm text-muted">{site.address}</dd>
        </div>
      </dl>
      <h2 className="pt-6 text-base font-extrabold text-foreground">
        ساعت پاسخگویی
      </h2>
      <p>
        شنبه تا پنجشنبه، ۹ صبح تا ۱۸ عصر — جمعه‌ها تا ۱۳ عصر.
      </p>
    </ContentPage>
  );
}
