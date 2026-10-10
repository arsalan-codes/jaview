import type { Metadata } from "next";

import { ContentPage } from "@/components/layout/content-page";
import { pageMetadata } from "@/lib/metadata";

export const metadata: Metadata = pageMetadata({
  path: "/terms",
  title: "شرایط استفاده",
  description: "شرایط استفاده از سامانهٔ ملکانو.",
});

export default function TermsPage() {
  return (
    <ContentPage eyebrow="راهنما" title="شرایط استفاده">
      <p>
        با استفاده از وب‌سایت ملکانو، شرایط زیر را می‌پذیرید.
        اگر با هر بخشی از این شرایط موافق نیستید، لطفاً از
        سایت استفاده نکنید.
      </p>
      <h2 className="pt-4 text-base font-extrabold text-foreground">
        ۱. حساب کاربری
      </h2>
      <p>
        شما موظفید اطلاعات دقیق و به‌روز ارائه دهید و از
        رمز عبور خود محافظت کنید. مسئولیت همهٔ فعالیت‌هایی
        که با حساب کاربری شما انجام می‌شود بر عهدهٔ شماست.
      </p>
      <h2 className="pt-4 text-base font-extrabold text-foreground">
        ۲. استفادهٔ مجاز
      </h2>
      <p>
        استفاده از سایت فقط برای اهداف شخصی و قانونی مجاز است.
        استخراج خودکار داده (اسکرپینگ) و استفادهٔ تجاری بدون
        کسب مجوز ممنوع است.
      </p>
      <h2 className="pt-4 text-base font-extrabold text-foreground">
        ۳. محدودیت مسئولیت
      </h2>
      <p>
        اطلاعات آگهی‌ها را آگهی‌دهندگان ارائه می‌کنند و ملکانو
        فقط بررسی اولیه‌ای روی آن‌ها انجام می‌دهد؛ بنابراین
        تأیید نهایی اطلاعات پیش از معامله بر عهدهٔ شماست.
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
