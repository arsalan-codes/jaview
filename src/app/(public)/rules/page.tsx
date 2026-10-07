import type { Metadata } from "next";

import { ContentPage } from "@/components/layout/content-page";

export const metadata: Metadata = {
  title: "قوانین و مقررات",
  description: "قوانین و مقررات استفاده از پلتفرم املاک پلاس پلاس.",
};

export default function RulesPage() {
  return (
    <ContentPage eyebrow="راهنما" title="قوانین و مقررات">
      <h2 className="pt-2 text-base font-extrabold text-foreground">
        ۱. ثبت آگهی
      </h2>
      <p>
        ثبت آگهی تنها برای کاربران ثبت‌نام شده امکان‌پذیر است.
        آگهی‌ها پس از بررسی تیم ما منتشر می‌شوند و هرگونه
        اطلاعات نادرست یا مخرب منجر به حذف آگهی و مسدودسازی
        حساب کاربری می‌شود.
      </p>
      <h2 className="pt-4 text-base font-extrabold text-foreground">
        ۲. دقت اطلاعات
      </h2>
      <p>
        اعلام‌کننده ملک موظف به ارائه اطلاعات دقیق درباره
        متراژ، وضعیت قانونی و مشخصات ملک است. تصاویر باید
        واقعی و مربوط به همین ملک باشند.
      </p>
      <h2 className="pt-4 text-base font-extrabold text-foreground">
        ۳. معاملات
      </h2>
      <p>
        معاملات نهایی خارج از پلتفرم انجام می‌شود و مسئولیت
        آن بر عوین طرفین معامله است. توصیه می‌شود حتماً
        قبل از معامله، کد پهپادی و سند ملک را از طریق دفتر
        املاک مربوطه بررسی کنید.
      </p>
      <h2 className="pt-4 text-base font-extrabold text-foreground">
        ۴. محتوای ممنوعه
      </h2>
      <p>
        انتشار آگهی‌های تبلیغاتی غیرمرتبط، محتوای توهین‌آمیز
        یا هرگونه محتوای غیرقانونی ممنوع است.
      </p>
      <h2 className="pt-4 text-base font-extrabold text-foreground">
        ۵. تغییر قوانین
      </h2>
      <p>
        {new Date().getFullYear()} — این قوانین در آینده قابل
        تغییر هستند و نسخه به‌روز در همین صفحه منتشر می‌شود.
      </p>
    </ContentPage>
  );
}
