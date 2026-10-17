"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Check, Loader2, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import Image from "next/image";
import { Dialog } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { PropertyStatusBadge } from "@/components/property/property-status-badge";
import { formatArea, formatListingPriceSummary } from "@/lib/format";
import type { PropertyCardDto } from "@/lib/dto";

/**
 * Admin property moderation table (spec §64).
 */

type Row = PropertyCardDto & {
  status: string;
  createdBy: { name: string; email: string } | null;
};

export function AdminPropertiesTable({
  properties,
}: {
  properties: Row[];
}) {
  const router = useRouter();
  const [pendingId, setPendingId] = React.useState<string | null>(null);
  const [rejecting, setRejecting] = React.useState<Row | null>(null);
  const [reason, setReason] = React.useState("");

  async function moderate(id: string, action: string, rejectReason?: string) {
    setPendingId(id);
    try {
      const res = await fetch(`/api/admin/properties/${id}/moderate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, rejectReason }),
      });
      const payload = await res.json();
      if (!res.ok) {
        toast.error(payload.error?.message ?? "عملیات ناموفق بود");
        return;
      }
      toast.success(
        action === "APPROVE"
          ? "آگهی تأیید و منتشر شد"
          : action === "REJECT"
            ? "آگهی رد شد"
            : "عملیات انجام شد",
      );
      router.refresh();
    } catch {
      toast.error("خطایی رخ داد.");
    } finally {
      setPendingId(null);
      setRejecting(null);
      setReason("");
    }
  }

  return (
    <div className="space-y-3">
      {properties.length === 0 ? (
        <p className="rounded-card border border-border-soft bg-surface p-8 text-center text-sm text-muted shadow-card">
          آگهی‌ای با این فیلترها یافت نشد.
        </p>
      ) : (
        properties.map((property) => (
          <article
            key={property.id}
            className="flex gap-4 rounded-card border border-border-soft bg-surface p-4 shadow-card"
          >
            <div className="relative h-20 w-28 shrink-0 overflow-hidden rounded-lg bg-primary-container">
              {property.imageUrl ? (
                <Image
                  src={property.imageUrl}
                  alt={property.imageAlt ?? property.title}
                  fill
                  sizes="112px"
                  className="object-cover"
                />
              ) : (
                <span className="flex size-full items-center justify-center text-2xl text-primary-200">
                  🏠
                </span>
              )}
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <a
                  href={`/properties/${property.slug}`}
                  target="_blank"
                  rel="noreferrer"
                  className="line-clamp-1 text-sm font-bold text-secondary hover:underline"
                >
                  {property.title}
                </a>
                <PropertyStatusBadge status={property.status} />
                <Badge variant="secondary">
                  {property.transactionType === "SALE"
                    ? "فروش"
                    : property.transactionType === "RENT"
                      ? "اجاره"
                      : "رهن"}
                </Badge>
              </div>
              <p className="mt-1 text-xs text-muted">
                {[property.district, property.city].filter(Boolean).join("، ")}
                {" — "}
                {formatArea(property.area)}
                {" — "}
                <span className="font-bold text-primary">
                  {formatListingPriceSummary(property)}
                </span>
              </p>
              <p className="mt-0.5 text-[11px] text-muted">
                ثبت‌کننده: {property.createdBy?.name ?? "—"} (
                <span dir="ltr">{property.createdBy?.email}</span>)
              </p>
            </div>

            <div className="flex shrink-0 flex-col justify-center gap-1.5 sm:flex-row sm:items-center">
              <Button
                size="sm"
                disabled={pendingId === property.id}
                onClick={() => void moderate(property.id, "APPROVE")}
                className="bg-success-container text-on-success-container hover:bg-success-container/80"
              >
                {pendingId === property.id ? (
                  <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Check className="size-3.5" aria-hidden="true" />
                )}
                تأیید
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={pendingId === property.id}
                onClick={() => setRejecting(property)}
              >
                <X className="size-3.5" aria-hidden="true" />
                رد
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={pendingId === property.id}
                onClick={() => void moderate(property.id, "ARCHIVE")}
              >
                بایگانی
              </Button>
              <Button
                size="sm"
                variant="destructive"
                disabled={pendingId === property.id}
                onClick={() => {
                  if (
                    window.confirm(
                      "آیا از حذف دائمی این آگهی مطمئن هستید؟",
                    )
                  ) {
                    void moderate(property.id, "DELETE");
                  }
                }}
              >
                حذف
              </Button>
            </div>
          </article>
        ))
      )}

      {/* Reject dialog */}
      <Dialog
        open={Boolean(rejecting)}
        onOpenChange={(open) => {
          if (!open) {
            setRejecting(null);
            setReason("");
          }
        }}
        title="دلیل رد آگهی"
      >
        <div className="space-y-4">
          <p className="text-sm text-muted">
            دلیل رد «{rejecting?.title}» را وارد کنید. این متن برای
            صاحب آگهی نمایش داده می‌شود.
          </p>
          <Textarea
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            rows={3}
            maxLength={500}
            placeholder="مثلاً: تصویر ارسالی با ملک مطابقت ندارد."
            aria-label="دلیل رد"
          />
          <div className="flex justify-end gap-2">
            <Button
              variant="outline"
              onClick={() => {
                setRejecting(null);
                setReason("");
              }}
            >
              انصراف
            </Button>
            <Button
              variant="destructive"
              disabled={!reason.trim() || pendingId === rejecting?.id}
              onClick={() =>
                rejecting && void moderate(rejecting.id, "REJECT", reason.trim())
              }
            >
              ثبت و رد آگهی
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}
