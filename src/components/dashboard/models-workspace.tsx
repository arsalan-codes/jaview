"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import {
  ModelUpload,
  type ModelAsset,
} from "@/components/dashboard/model-upload";

/**
 * Standalone 3D-model workspace uploader.
 *
 * The property form keeps its own uploader instance; this one exists so
 * specialists (architect, civil engineer, surveyor) can upload models
 * and have the server validate them without a listing of their own.
 * When the server accepts the bytes, the server-rendered list on the
 * page is refreshed.
 */
export function ModelsWorkspace() {
  const router = useRouter();
  const [asset, setAsset] = React.useState<ModelAsset | null>(null);

  return (
    <div className="rounded-card border border-border-soft bg-surface p-4 shadow-card sm:p-6">
      <ModelUpload
        value={asset}
        onChange={(next) => {
          setAsset(next);
          if (next?.status === "ready") {
            toast.success("مدل سه‌بعدی آپلود و تأیید شد.");
            setAsset(null);
            router.refresh();
          }
        }}
      />
      <p className="mt-3 text-[11px] leading-6 text-muted">
        مدل‌های آپلودشده در این فضا نگه‌داری و وضعیت‌شان پیگیری می‌شود؛ برای
        اتصال یک مدل به آگهی، همان فایل را در مرحلهٔ «مدل سه‌بعدی» فرم آگهی
        انتخاب کنید.
      </p>
    </div>
  );
}
