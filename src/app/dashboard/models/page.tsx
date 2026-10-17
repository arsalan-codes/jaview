import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Box } from "lucide-react";

import { getSessionUser } from "@/lib/auth";
import { EmptyState } from "@/components/ui/empty-state";
import { ModelsWorkspace } from "@/components/dashboard/models-workspace";
import { MODEL_STATUS } from "@/config/dashboard";
import { listUserModels } from "@/services/model.service";
import {
  formatFileSize,
  formatJalaliDate,
  formatNumber,
  toPersianDigits,
} from "@/lib/format";

export const metadata: Metadata = {
  title: "مدل‌های سه‌بعدی",
};

/**
 * /dashboard/models — the 3D-model workspace for specialist accounts
 * (architect, civil engineer, surveyor) and anyone who uploads models.
 * Upload is server-validated; the list tracks every asset's lifecycle.
 */
export default async function ModelsPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  const models = await listUserModels(user);

  return (
    <div className="space-y-6">
      <header>
        <h1 className="font-display text-h1 font-black text-balance text-foreground">
          مدل‌های سه‌بعدی
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-7 text-muted">
          فضای کاری مدل‌سازی شما: فایل‌های GLB/glTF پس از اعتبارسنجی سرور
          (ساختار فایل، سقف حجم و بودجهٔ مثلث‌ها) در همین فضا نگه‌داری و
          پیگیری می‌شوند.
        </p>
      </header>

      <ModelsWorkspace />

      <section>
        <h2 className="flex items-center gap-2 text-sm font-bold text-foreground">
          <Box className="size-4 text-secondary" aria-hidden="true" />
          مدل‌های شما
        </h2>
        {models.length === 0 ? (
          <div className="mt-4">
            <EmptyState
              title="هنوز مدلی آپلود نشده است"
              description="با آپلودر بالا اولین مدل سه‌بعدی‌تان را ارسال کنید تا پس از تأیید سرور اینجا نمایش داده شود."
            />
          </div>
        ) : (
          <ul className="mt-4 grid gap-3 sm:grid-cols-2">
            {models.map((model) => {
              const status = MODEL_STATUS[model.status] ?? {
                label: model.status,
                className: "bg-surface-container-high text-muted",
              };
              return (
                <li
                  key={model.id}
                  className="rounded-card border border-border-soft bg-surface p-4 shadow-card"
                >
                  <div className="flex items-center gap-3">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-secondary-container text-secondary">
                      <Box className="size-5" aria-hidden="true" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-bold text-foreground">
                        {model.name}
                      </span>
                      <span className="mt-0.5 block text-[11px] text-muted">
                        {formatJalaliDate(model.createdAt)}
                      </span>
                    </span>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold ${status.className}`}
                    >
                      {status.label}
                    </span>
                  </div>
                  <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
                    <div className="rounded-lg bg-surface-container px-2 py-2">
                      <dt className="text-[10px] text-muted">حجم</dt>
                      <dd className="mt-0.5 text-xs font-bold text-foreground">
                        {formatFileSize(model.size)}
                      </dd>
                    </div>
                    <div className="rounded-lg bg-surface-container px-2 py-2">
                      <dt className="text-[10px] text-muted">مثلث‌ها</dt>
                      <dd className="mt-0.5 text-xs font-bold text-foreground">
                        {model.triangleCount !== null
                          ? toPersianDigits(formatNumber(model.triangleCount))
                          : "—"}
                      </dd>
                    </div>
                    <div className="rounded-lg bg-surface-container px-2 py-2">
                      <dt className="text-[10px] text-muted">متصل به آگهی</dt>
                      <dd className="mt-0.5 text-xs font-bold text-foreground">
                        {toPersianDigits(formatNumber(model._count.properties))}
                      </dd>
                    </div>
                  </dl>
                  {model.status === "failed" && model.error ? (
                    <p className="mt-3 rounded-lg bg-danger/10 px-3 py-2 text-[11px] leading-5 text-danger">
                      {model.error}
                    </p>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
