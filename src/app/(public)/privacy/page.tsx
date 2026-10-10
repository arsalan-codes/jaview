import type { Metadata } from "next";

import { ContentPage } from "@/components/layout/content-page";
import { pageMetadata } from "@/lib/metadata";

export const metadata: Metadata = pageMetadata({
  path: "/privacy",
  title: "حریم خصوصی",
  description: "سیاست حریم خصوصی ملکانو.",
});

export default function PrivacyPage() {
  return (
    <ContentPage eyebrow="امنیت و اعتماد" title="حریم خصوصی">
      <h2 className="pt-2 text-base font-extrabold text-foreground">
        اطلاعاتی که جمع‌آوری می‌کنیم
      </h2>
      <p>
        هنگام ثبت‌نام، نام، ایمیل و شماره موبایل شما در پایگاه
        دادهٔ ملکانو ذخیره می‌شود. این اطلاعات فقط برای ارائهٔ
        خدمات و ارتباط با شما استفاده می‌شود و جز در موارد
        ذکرشده در همین سند یا الزام قانونی، با اشخاص ثالث به
        اشتراک گذاشته نمی‌شود.
      </p>
      <h2 className="pt-4 text-base font-extrabold text-foreground">
        کوکی‌ها و آمار بازدید
      </h2>
      <p>
        برای عملکرد صحیح سایت از کوکی‌های ضروری نشست استفاده
        می‌کنیم. آمار بازدید به‌صورت تجمیعی و بدون شناسایی
        فردی ثبت می‌شود.
      </p>
      <h2 className="pt-4 text-base font-extrabold text-foreground">
        اشتراک‌گذاری با مشاوران
      </h2>
      <p>
        هنگامی که از طریق پیام یا تلفن با مشاوری تماس می‌گیرید،
        اطلاعات تماس شما فقط در اختیار همان مشاور قرار
        می‌گیرد.
      </p>
      <h2 className="pt-4 text-base font-extrabold text-foreground">
        حقوق شما
      </h2>
      <p>
        شما می‌توانید در هر زمان از طریق پروفایل خود، اطلاعات
        شخصی‌تان را ویرایش کنید یا درخواست حذف کامل حساب
        کاربری را ثبت کنید.
      </p>
    </ContentPage>
  );
}
