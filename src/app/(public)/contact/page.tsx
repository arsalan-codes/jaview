import type { Metadata } from "next";

import { Mail, MapPin, Phone } from "lucide-react";

import { ContentPage } from "@/components/layout/content-page";
import { site } from "@/config/site";
import { pageMetadata } from "@/lib/metadata";
import { toPersianDigits } from "@/lib/format";

export const metadata: Metadata = pageMetadata({
  path: "/contact",
  title: "تماس با ما",
  description: "اطلاعات تماس با تیم پشتیبانی ملکانو؛ تلفن، ایمیل و نشانی دفتر.",
});

export default function ContactPage() {
  return (
    <ContentPage
      eyebrow="پشتیبانی"
      title="تماس با ما"
      subtitle="در ساعات کاری، پاسخگوی شما هستیم"
    >
      <p>
        برای طرح پرسش‌ها، ارائهٔ پیشنهادها یا گزارش مشکلات، می‌توانید از
        راه‌های زیر با تیم پشتیبانی تماس بگیرید.
      </p>
      <dl className="space-y-4 pt-2">
        <div className="flex items-start gap-3 rounded-card border border-border-soft bg-surface p-4 shadow-card">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-secondary-container text-secondary">
            <Phone className="size-5" aria-hidden="true" />
          </span>
          <div>
            <dt className="text-sm font-bold text-foreground">تلفن پشتیبانی</dt>
            <dd className="mt-1 text-sm text-muted" dir="ltr">
              <a href={`tel:${site.phoneIntl}`} className="transition-colors hover:text-secondary">
                {toPersianDigits(site.phone)}
              </a>
            </dd>
          </div>
        </div>
        <div className="flex items-start gap-3 rounded-card border border-border-soft bg-surface p-4 shadow-card">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-secondary-container text-secondary">
            <Mail className="size-5" aria-hidden="true" />
          </span>
          <div>
            <dt className="text-sm font-bold text-foreground">ایمیل</dt>
            <dd className="mt-1 text-sm text-muted" dir="ltr">
              <a href={`mailto:${site.email}`} className="transition-colors hover:text-secondary">
                {site.email}
              </a>
            </dd>
          </div>
        </div>
        <div className="flex items-start gap-3 rounded-card border border-border-soft bg-surface p-4 shadow-card">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-secondary-container text-secondary">
            <MapPin className="size-5" aria-hidden="true" />
          </span>
          <div>
            <dt className="text-sm font-bold text-foreground">آدرس دفتر مرکزی</dt>
            <dd className="mt-1 text-sm text-muted">{site.address}</dd>
          </div>
        </div>
      </dl>
      <h2 className="pt-6 text-base font-extrabold text-foreground">
        ساعت پاسخگویی
      </h2>
      <p>
        شنبه تا پنجشنبه از ساعت ۹ تا ۱۸؛ جمعه‌ها از ساعت ۹ تا ۱۳.
      </p>
    </ContentPage>
  );
}
