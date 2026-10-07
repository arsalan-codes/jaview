import type { Metadata } from "next";

import { ContentPage } from "@/components/layout/content-page";

export const metadata: Metadata = {
  title: "حریم خصوصی",
  description: "سیاست حریم خصوصی املاک پلاس پلاس.",
};

export default function PrivacyPage() {
  return (
    <ContentPage eyebrow="امنیت و اعتماد" title="حریم خصوصی">
      <h2 className="pt-2 text-base font-extrabold text-foreground">
        اطلاعاتی که جمع‌آوری می‌کنیم
      </h2>
      <p>
        هنگام ثبت‌نام، نام، ایمیل و شماره موبایل شما در دیتابیس
        ما ذخیره می‌شود. این اطلاعات تنها برای ارائه خدمات و
        ارتباط با شما استفاده می‌شود و هرگز به اشتراک گذاشته
        نمی‌شود.
      </p>
      <h2 className="pt-4 text-base font-extrabold text-foreground">
        کوکی‌ها و تحلیل
      </h2>
      <p>
        برای بهبود تجربه کاربری از کوکی‌های ضروری جلسه استفاده
        می‌کنیم. آمار بازدید به‌صورت تجمیعی و بدون شناسایی
        فردی ثبت می‌شود.
      </p>
      <h2 className="pt-4 text-base font-extrabold text-foreground">
        اشتراک‌گذاری با مشاوران
      </h2>
      <p>
        هنگام تماس با مشاور از طریق پیام یا تلفن، اطلاعات تماس
        شما تنها با همان مشاور به اشتراک گذاشته می‌شود.
      </p>
      <h2 className="pt-4 text-base font-extrabold text-foreground">
        حقوق شما
      </h2>
      <p>
        شما می‌توانید در هر زمان از طریق پروفایل خود، اطلاعات
        شخصی‌تان را ویرایش یا درخواست حذف کامل حساب کاربری
        بدهید.
      </p>
    </ContentPage>
  );
}
