import type { Metadata } from "next";

import { ContentPage } from "@/components/layout/content-page";

export const metadata: Metadata = {
  title: "شرایط استفاده",
  description: "شرایط استفاده از پلتفرم املاک پلاس پلاس.",
};

export default function TermsPage() {
  return (
    <ContentPage eyebrow="راهنما" title="شرایط استفاده">
      <p>
        با استفاده از {new Date().getFullYear()} وب‌سایت املاک
        پلاس، شما شرایط زیر را می‌پذیرید. اگر با هر بخشی از
        این شرایط موافق نیستید، لطفاً از استفاده از سایت
        خودداری کنید.
      </p>
      <h2 className="pt-4 text-base font-extrabold text-foreground">
        ۱. حساب کاربری
      </h2>
      <p>
        شما موظفید اطلاعات دقیق و به‌روز ارائه دهید و از
        امنیت رمز عبور خود محافظت کنید. مسئولیت تمام فعالیت‌ها
        تحت حساب کاربری شماست.
      </p>
      <h2 className="pt-4 text-base font-extrabold text-foreground">
        ۲. استفاده پذیرفتنی
      </h2>
      <p>
        استفاده از سایت فقط برای اهداف شخصی و قانونی مجاز است.
        اسکریپ‌نویسی، جمع‌آوری خودکار داده و استفاده تجاری
        بدون مجوز ممنوع است.
      </p>
      <h2 className="pt-4 text-base font-extrabold text-foreground">
        ۳. محدودیت مسئولیت
      </h2>
      <p>
        اطلاعات آگهی‌ها توسط اعلام‌کنندگان ارائه می‌شود و
        صحت آن‌ها بررسی اولیه دارد؛ بنابراین پیش از انجام
        معامله، تایید نهایی بر عهده شماست.
      </p>
      <h2 className="pt-4 text-base font-extrabold text-foreground">
        ۴. قانون حاکم
      </h2>
      <p>
        این شرایط تابع قوانین جمهوری اسلامی ایران است.
      </p>
    </ContentPage>
  );
}
