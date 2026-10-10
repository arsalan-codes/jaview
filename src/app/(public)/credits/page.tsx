import { readFileSync } from "node:fs";
import { join } from "node:path";

import type { Metadata } from "next";

import { ContentPage } from "@/components/layout/content-page";

export const metadata: Metadata = {
  title: "منابع و ارجاعات",
  description:
    "پدیدآورنده، عنوان و لایسنس تصاویر و فونت‌های استفاده‌شده در ملکانو.",
};

type Credit = {
  file: string;
  title?: string | null;
  creator?: string | null;
  license: string;
  licenseVersion?: string | null;
  licenseUrl?: string | null;
  source?: string | null;
  provider?: string | null;
};

const LICENCE_NAMES: Record<string, string> = {
  cc0: "CC0",
  pdm: "علامت عمومی",
  by: "CC BY",
  "by-sa": "CC BY-SA",
};

function licenceLabel(credit: Credit): string {
  const base = LICENCE_NAMES[credit.license] ?? credit.license;
  return credit.licenseVersion ? `${base} ${credit.licenseVersion}` : base;
}

/**
 * Attribution for the photography on this site.
 *
 * CC BY and CC BY-SA both require credit in a reasonable manner, so the
 * metadata captured by scripts/fetch-photos.mjs is rendered here rather than
 * living only in the repository. Read defensively: on a checkout that has
 * never run the fetcher the file is absent and the page degrades to a note
 * instead of failing the build.
 */
function readCredits(): Credit[] {
  try {
    const path = join(
      process.cwd(),
      "public",
      "uploads",
      "photos",
      "credits.json",
    );
    const parsed: unknown = JSON.parse(readFileSync(path, "utf8"));
    return Array.isArray(parsed) ? (parsed as Credit[]) : [];
  } catch {
    return [];
  }
}

export default function CreditsPage() {
  const credits = readCredits();

  return (
    <ContentPage
      eyebrow="شفافیت"
      title="منابع و ارجاعات"
      subtitle="تصاویر و فونت‌های بخش‌های مختلف سایت از مجموعه‌های آزاد تهیه شده‌اند."
    >
      <p>
        عکس‌های بخش‌های اصلی سایت — تصویر صفحه نخست، کاشی‌های دسته‌بندی،
        کارت شهرها و گالری آگهی‌ها — از پایگاه Openverse تهیه شده‌اند. همه
        آن‌ها با مجوز Creative Commons (CC0، علامت عمومی، CC BY یا CC BY-SA)
        منتشر شده‌اند و استفاده تجاری آن‌ها مجاز است.
      </p>
      <p>
        مجوزهای CC BY و CC BY-SA وظیفه‌اند ذکر پدیدآورنده، عنوان اثر و نام
        مجوز را داشته باشند؛ جدول زیر همان ارجاع است.
      </p>

      {credits.length === 0 ? (
        <p className="rounded-card border border-border-soft bg-surface p-4 text-muted">
          فهرست ارجاعات در این نسخه از سایت در دسترس نیست.
        </p>
      ) : (
        <ul className="space-y-3 pt-2">
          {credits.map((credit) => (
            <li
              key={credit.file}
              className="rounded-card border border-border-soft bg-surface p-4"
            >
              <p className="text-sm font-bold text-foreground">
                {credit.title || credit.file}
              </p>
              <p className="mt-1 text-xs leading-6 text-muted">
                {credit.creator || "نامشخص"}
                {" · "}
                <a
                  href={
                    credit.licenseUrl || "https://creativecommons.org/licenses/"
                  }
                  target="_blank"
                  rel="noreferrer"
                  className="underline underline-offset-2 hover:text-foreground"
                  dir="ltr"
                >
                  {licenceLabel(credit)}
                </a>
                {credit.source ? (
                  <>
                    {" · "}
                    <a
                      href={credit.source}
                      target="_blank"
                      rel="noreferrer"
                      className="underline underline-offset-2 hover:text-foreground"
                    >
                      منبع
                    </a>
                  </>
                ) : null}
                {credit.provider ? ` · ${credit.provider}` : ""}
              </p>
            </li>
          ))}
        </ul>
      )}

      <p className="pt-4 text-xs leading-6 text-muted">
        فایل‌های تصویری در پوشه public/uploads/photos نگهداری می‌شوند و فایل
        کامل ارجاعات به‌صورت ماشین‌خوان در credits.json کنار همان تصاویر
        قرار دارد.
      </p>
      <p className="pt-4 text-sm leading-7 text-foreground/90">
        نکتهٔ دیگر، فونت‌های سایت است: متن بدنه با «وزیرمتن»، تیترها با
        «استعداد» و شماره‌ها و برچسب‌های بخش‌ها با «یکان» (نسخهٔ کلاسیک،
        مجوز SIL Open Font License 1.1؛ اشکال اصلی حروف اثر مسعود سپهر)
        نمایش داده می‌شوند. فایل‌های فونت در پوشهٔ public/fonts نگهداری
        می‌شوند.
      </p>
    </ContentPage>
  );
}
