import type { Metadata } from "next";

import { ContentPage } from "@/components/layout/content-page";
import { pageMetadata } from "@/lib/metadata";

export const metadata: Metadata = pageMetadata({
  path: "/rules",
  title: "قوانین و مقررات",
  description: "قوانین و مقررات استفاده از سامانهٔ ملکانو.",
});

export default function RulesPage() {
  return (
    <ContentPage eyebrow="راهنما" title="قوانین و مقررات">
      <h2 className="pt-2 text-base font-extrabold text-foreground">
        ۱. ثبت آگهی
      </h2>
      <p>
        ثبت آگهی فقط برای کاربران ثبت‌نام‌شده امکان‌پذیر است.
        آگهی‌ها پس از بررسی تیم ما منتشر می‌شوند و ثبت اطلاعات
        نادرست یا مخرب موجب حذف آگهی و مسدود شدن حساب کاربری
        می‌شود.
      </p>
      <h2 className="pt-4 text-base font-extrabold text-foreground">
        ۲. دقت اطلاعات
      </h2>
      <p>
        آگهی‌دهنده موظف است اطلاعات دقیقی دربارهٔ متراژ، وضعیت
        حقوقی و مشخصات ملک ارائه کند. تصاویر باید واقعی و مربوط
        به همان ملک باشند.
      </p>
      <h2 className="pt-4 text-base font-extrabold text-foreground">
        ۳. معاملات
      </h2>
      <p>
        معامله خارج از این سامانه انجام می‌شود و مسئولیت آن بر
        عهدهٔ طرفین معامله است. توصیه می‌شود پیش از معامله، کد
        رهگیری و سند ملک را از طریق دفتر املاک یا مراجع رسمی
        بررسی کنید.
      </p>
      <h2 className="pt-4 text-base font-extrabold text-foreground">
        ۴. محتوای ممنوعه
      </h2>
      <p>
        انتشار آگهی تبلیغاتی نامرتبط، محتوای توهین‌آمیز و هر
        محتوای خلاف قانون ممنوع است.
      </p>
      <h2 className="pt-4 text-base font-extrabold text-foreground">
        ۵. تغییر قوانین
      </h2>
      <p>
        ملکانو می‌تواند این قوانین را در آینده تغییر دهد؛ نسخهٔ
        به‌روز همواره در همین صفحه منتشر می‌شود.
      </p>
    </ContentPage>
  );
}
