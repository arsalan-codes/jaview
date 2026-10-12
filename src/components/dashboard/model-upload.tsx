"use client";

import * as React from "react";
import { toast } from "sonner";
import {
  AlertTriangle,
  Box,
  CheckCircle2,
  Loader2,
  RotateCcw,
  Trash2,
  Upload,
  X,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { formatFileSize, toPersianDigits } from "@/lib/format";
import { cn } from "@/lib/utils";

/**
 * GLB/glTF uploader for the listing form's «مدل سه‌بعدی» step.
 *
 * Two statuses are kept apart on purpose (spec §upload): the progress
 * bar reflects bytes actually transferred (XHR `upload.onprogress`, not
 * a timer), while «در حال اعتبارسنجی» covers the window after the last
 * byte where the *server* is checking the file. Nothing here declares
 * the file valid — only a server response with `status: "ready"` does,
 * and success is reported only then.
 *
 * Any local preview would have to run off an object URL that is revoked
 * on cleanup; the canonical reference is always the server file, which
 * is what the placement step loads once (and only once) it is ready.
 */

export type ModelAsset = {
  id: string;
  name: string;
  url: string;
  size: number;
  status: string;
  error: string | null;
  boundingBox: { min: number[]; max: number[] } | null;
  triangleCount: number | null;
  textureCount: number | null;
};

type Phase = "idle" | "uploading" | "failed";

const MAX_BYTES = 30 * 1024 * 1024;

export function ModelUpload({
  value,
  onChange,
}: {
  value: ModelAsset | null;
  onChange: (asset: ModelAsset | null) => void;
}) {
  const inputRef = React.useRef<HTMLInputElement>(null);
  const fileRef = React.useRef<File | null>(null);
  const xhrRef = React.useRef<XMLHttpRequest | null>(null);
  // Shared by the direct-PUT and chunked paths: cancel flips this and
  // aborts the in-flight controller.
  const abortedRef = React.useRef(false);
  const chunkAbortRef = React.useRef<AbortController | null>(null);

  const [phase, setPhase] = React.useState<Phase>("idle");
  const [progress, setProgress] = React.useState(0);
  const [error, setError] = React.useState<string | null>(null);

  const busy = phase === "uploading";
  // All bytes are gone but no answer yet — the server is validating.
  const validating = busy && progress >= 100;

  React.useEffect(() => {
    return () => {
      xhrRef.current?.abort();
      chunkAbortRef.current?.abort();
    };
  }, []);

  function reset() {
    xhrRef.current = null;
    chunkAbortRef.current = null;
    abortedRef.current = false;
    setPhase("idle");
    setProgress(0);
    setError(null);
  }

  function fail(message: string) {
    setPhase("failed");
    setProgress(0);
    setError(message);
  }

  /**
   * Multipart fallback for drivers without presigning (local storage).
   * On serverless platforms the request body cap (~4.5MB) makes this
   * unusable for models — the direct flow below is the main path.
   */
  function startServerUpload(file: File) {
    const xhr = new XMLHttpRequest();
    xhrRef.current = xhr;

    xhr.upload.onprogress = (event) => {
      if (!event.lengthComputable) return;
      setProgress(Math.min(100, Math.round((event.loaded / event.total) * 100)));
    };

    xhr.onload = () => {
      xhrRef.current = null;
      let payload: {
        data?: { model?: ModelAsset };
        error?: { message?: string; details?: Array<{ message?: string }> };
      } = {};
      try {
        payload = JSON.parse(xhr.responseText) as typeof payload;
      } catch {
        payload = {};
      }

      const model = payload.data?.model;
      if (xhr.status >= 200 && xhr.status < 300 && model?.status === "ready") {
        onChange(model);
        setPhase("idle");
        setProgress(0);
        toast.success("فایل مدل با موفقیت بارگذاری و بررسی شد");
        return;
      }

      // Prefer the server's per-file messages (they name the exact rule
      // that failed) and fall back to the envelope message.
      const details = payload.error?.details
        ?.map((item) => item.message)
        .filter((message): message is string => Boolean(message));
      const message =
        details && details.length > 0
          ? details.join("\n")
          : (payload.error?.message ?? "بارگذاری مدل ناموفق بود.");
      fail(message);
    };

    xhr.onerror = () => {
      xhrRef.current = null;
      fail("خطا در ارتباط با سرور؛ دوباره تلاش کنید.");
    };

    xhr.onabort = () => {
      xhrRef.current = null;
      reset();
    };

    const formData = new FormData();
    formData.append("file", file);
    xhr.open("POST", "/api/models");
    xhr.send(formData);
  }

  function startUpload(file: File) {
    const lower = file.name.toLowerCase();
    if (!lower.endsWith(".glb") && !lower.endsWith(".gltf")) {
      toast.error("فقط فایل GLB یا glTF انتخاب کنید.");
      return;
    }
    if (file.size > MAX_BYTES) {
      toast.error("حجم فایل نباید بیشتر از ۳۰ مگابایت باشد.");
      return;
    }

    fileRef.current = file;
    setError(null);
    setProgress(0);
    setPhase("uploading");
    abortedRef.current = false;
    void runUpload(file);
  }

  async function runUpload(file: File) {
    let aborted = false;
    try {
      // Step 1 — ask the server how to upload.
      const presignRes = await fetch("/api/models/presign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: file.name, size: file.size, type: file.type }),
      });
      const presignPayload = (await presignRes.json().catch(() => ({}))) as {
        data?: {
          upload?:
            | { mode: "direct"; key: string; uploadUrl: string; contentType: string }
            | { mode: "server" };
        };
        error?: { message?: string };
      };

      if (!presignRes.ok || !presignPayload.data?.upload) {
        fail(
          presignPayload.error?.message ??
            "آماده‌سازی آپلود ناموفق بود؛ دوباره تلاش کنید.",
        );
        return;
      }

      const plan = presignPayload.data.upload;
      if (plan.mode === "server") {
        startServerUpload(file);
        return;
      }

      // Step 2 — stream the bytes straight to the bucket (no request-body
      // limit; progress comes from the PUT itself).
      const xhr = new XMLHttpRequest();
      xhrRef.current = xhr;
      xhr.open("PUT", plan.uploadUrl);
      xhr.setRequestHeader("Content-Type", plan.contentType);

      const finished = new Promise<boolean>((resolve) => {
        xhr.onload = () => resolve(xhr.status >= 200 && xhr.status < 300);
        xhr.onerror = () => resolve(false);
        xhr.onabort = () => {
          xhrRef.current = null;
          aborted = true;
          reset();
          resolve(false);
        };
      });
      xhr.send(file);
      const uploaded = await finished;
      xhrRef.current = null;

      if (!uploaded) {
        if (aborted) return;
        // Presigned PUT failed (most commonly: the bucket does not yet
        // allow browser PUTs). Fall back to the server-relayed chunked
        // upload — same-origin slices, no bucket CORS involved.
        await runChunkedUpload(file, abortedRef);
        return;
      }

      // Step 3 — the server downloads the exact bytes and validates.
      setProgress(100);
      const confirmRes = await fetch("/api/models", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: plan.key, name: file.name, size: file.size }),
      });
      const payload = (await confirmRes.json().catch(() => ({}))) as {
        data?: { model?: ModelAsset };
        error?: { message?: string; details?: Array<{ message?: string }> };
      };

      const model = payload.data?.model;
      if (confirmRes.ok && model?.status === "ready") {
        onChange(model);
        setPhase("idle");
        setProgress(0);
        toast.success("فایل مدل با موفقیت بارگذاری و بررسی شد");
        return;
      }

      const details = payload.error?.details
        ?.map((item) => item.message)
        .filter((message): message is string => Boolean(message));
      const message =
        details && details.length > 0
          ? details.join("\n")
          : (payload.error?.message ?? "اعتبارسنجی مدل ناموفق بود.");
      fail(message);
    } catch {
      xhrRef.current = null;
      fail("خطا در ارتباط با سرور؛ دوباره تلاش کنید.");
    }
  }

  /**
   * Server-relayed fallback: send the file as ≤4MiB same-origin slices
   * (a serverless request body cannot carry the whole GLB), then let
   * the server assemble, validate and store the assembled file.
   */
  async function runChunkedUpload(file: File, aborted: { current: boolean }) {
    try {
      const initRes = await fetch("/api/models/chunks/init", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: file.name, size: file.size, type: file.type }),
      });
      const initPayload = (await initRes.json().catch(() => ({}))) as {
        data?: { upload?: { uploadId: string; token: string; partSize: number; totalParts: number } };
        error?: { message?: string };
      };
      const plan = initPayload.data?.upload;
      if (!initRes.ok || !plan) {
        fail(initPayload.error?.message ?? "آماده‌سازی آپلود ناموفق بود؛ دوباره تلاش کنید.");
        return;
      }

      const controller = new AbortController();
      chunkAbortRef.current = controller;
      const signal = controller.signal;

      let uploadedBytes = 0;
      for (let index = 0; index < plan.totalParts; index += 1) {
        if (aborted.current || signal.aborted) {
          void fetch("/api/models/chunks/complete", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              uploadId: plan.uploadId,
              token: plan.token,
              name: file.name,
              size: file.size,
              totalParts: plan.totalParts,
              mode: "abort",
            }),
          }).catch(() => undefined);
          reset();
          return;
        }

        const slice = file.slice(index * plan.partSize, (index + 1) * plan.partSize);
        const partRes = await fetch(
          `/api/models/chunks/part?uploadId=${encodeURIComponent(plan.uploadId)}&token=${encodeURIComponent(plan.token)}&index=${index}`,
          { method: "PUT", body: slice, signal },
        );
        if (!partRes.ok) {
          const partPayload = (await partRes.json().catch(() => ({}))) as { error?: { message?: string } };
          fail(partPayload.error?.message ?? "ارسال بخش فایل ناموفق بود؛ دوباره تلاش کنید.");
          return;
        }
        uploadedBytes += slice.size;
        setProgress(Math.min(99, Math.round((uploadedBytes / file.size) * 100)));
      }

      // Assembly + server validation.
      setProgress(100);
      const completeRes = await fetch("/api/models/chunks/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal,
        body: JSON.stringify({
          uploadId: plan.uploadId,
          token: plan.token,
          name: file.name,
          size: file.size,
          totalParts: plan.totalParts,
        }),
      });
      const payload = (await completeRes.json().catch(() => ({}))) as {
        data?: { model?: ModelAsset };
        error?: { message?: string; details?: Array<{ message?: string }> };
      };

      const model = payload.data?.model;
      if (completeRes.ok && model?.status === "ready") {
        onChange(model);
        setPhase("idle");
        setProgress(0);
        toast.success("فایل مدل با موفقیت بارگذاری و بررسی شد");
        return;
      }

      const details = payload.error?.details
        ?.map((item) => item.message)
        .filter((message): message is string => Boolean(message));
      fail(
        details && details.length > 0
          ? details.join("\n")
          : (payload.error?.message ?? "اعتبارسنجی مدل ناموفق بود."),
      );
    } catch {
      chunkAbortRef.current = null;
      if (!aborted.current) {
        fail("خطا در ارتباط با سرور؛ دوباره تلاش کنید.");
      }
    }
  }

  function onPick(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    // Allow re-picking the same file after a failure.
    event.target.value = "";
    if (file) startUpload(file);
  }

  function cancel() {
    abortedRef.current = true;
    xhrRef.current?.abort();
    chunkAbortRef.current?.abort();
  }

  async function remove() {
    if (!value) return;
    try {
      const res = await fetch(`/api/models/${value.id}`, { method: "DELETE" });
      if (!res.ok) {
        const payload = (await res.json().catch(() => null)) as {
          error?: { message?: string };
        } | null;
        toast.error(payload?.error?.message ?? "حذف فایل ناموفق بود");
        return;
      }
      fileRef.current = null;
      reset();
      onChange(null);
      toast.success("فایل مدل حذف شد");
    } catch {
      toast.error("خطا در حذف فایل مدل");
    }
  }

  /* ---------------------------------------------------------------- */

  if (value) {
    return (
      <div className="space-y-3">
        <div className="flex items-start gap-3 rounded-lg border border-success/40 bg-success/10 p-3">
          <CheckCircle2
            className="mt-0.5 size-5 shrink-0 text-success"
            aria-hidden="true"
          />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-bold text-foreground">
              {value.name}
            </p>
            <p className="mt-0.5 text-[11px] text-muted">
              {formatFileSize(value.size)}
              {value.triangleCount !== null ? (
                <>
                  {" · "}
                  {toPersianDigits(value.triangleCount)} مثلث
                </>
              ) : null}
              {value.textureCount !== null ? (
                <>
                  {" · "}
                  {toPersianDigits(value.textureCount)} تکسچر
                </>
              ) : null}
            </p>
            <p className="mt-0.5 text-[11px] font-bold text-success">
              از سوی سرور تأیید شد
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => inputRef.current?.click()}
              title="جایگزینی فایل"
            >
              <RotateCcw className="size-4" aria-hidden="true" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={remove}
              title="حذف فایل"
              className="text-danger hover:text-danger"
            >
              <Trash2 className="size-4" aria-hidden="true" />
            </Button>
          </div>
        </div>

        <input
          ref={inputRef}
          type="file"
          accept=".glb,.gltf,model/gltf-binary,model/gltf+json"
          className="hidden"
          onChange={onPick}
        />
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <input
        ref={inputRef}
        type="file"
        accept=".glb,.gltf,model/gltf-binary,model/gltf+json"
        className="hidden"
        onChange={onPick}
        disabled={busy}
      />

      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={busy}
        className={cn(
          "flex w-full flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed px-4 py-8 text-center transition-colors",
          "border-border-soft bg-primary-container hover:border-accent-600/50",
          busy && "pointer-events-none opacity-70",
        )}
      >
        <Box className="size-7 text-accent-600" aria-hidden="true" />
        <span className="text-sm font-bold text-foreground">
          {busy ? "در حال بارگذاری…" : "انتخاب فایل مدل سه‌بعدی"}
        </span>
        <span className="text-[11px] text-muted">
          GLB یا glTF خودکفا، حداکثر ۳۰ مگابایت · تکسچر باید جاسازی‌شده باشد
        </span>
      </button>

      {busy ? (
        <div className="space-y-2 rounded-lg border border-border-soft bg-surface p-3">
          <div className="flex items-center justify-between gap-2">
            <p className="truncate text-xs font-bold text-foreground">
              {validating ? "در حال اعتبارسنجی سرور…" : "در حال بارگذاری…"}
            </p>
            <div className="flex items-center gap-2">
              {!validating ? (
                <span className="text-[11px] tabular-nums text-muted">
                  {toPersianDigits(progress)}٪
                </span>
              ) : (
                <Loader2
                  className="size-3.5 animate-spin text-accent-600"
                  aria-hidden="true"
                />
              )}
              <Button type="button" variant="ghost" size="sm" onClick={cancel}>
                <X className="size-4" aria-hidden="true" />
                انصراف
              </Button>
            </div>
          </div>
          <div
            className="h-1.5 overflow-hidden rounded-full bg-border-soft"
            role="progressbar"
            aria-valuenow={progress}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="پیشرفت بارگذاری مدل"
          >
            <div
              className={cn(
                "h-full rounded-full transition-[width] duration-150",
                validating ? "bg-success" : "bg-accent-600",
              )}
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      ) : null}

      {phase === "failed" ? (
        <div className="flex items-start gap-2.5 rounded-lg border border-danger/40 bg-danger/10 p-3">
          <AlertTriangle
            className="mt-0.5 size-4.5 shrink-0 text-danger"
            aria-hidden="true"
          />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold text-danger">
              فایل از اعتبارسنجی سرور رد شد
            </p>
            {error ? (
              <p className="mt-1 whitespace-pre-line text-[11px] leading-5 text-foreground">
                {error}
              </p>
            ) : null}
          </div>
          <div className="flex shrink-0 gap-1">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => fileRef.current && startUpload(fileRef.current)}
            >
              <RotateCcw className="size-3.5" aria-hidden="true" />
              تلاش دوباره
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => inputRef.current?.click()}
            >
              <Upload className="size-3.5" aria-hidden="true" />
              انتخاب مجدد
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
