"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import Image from "next/image";
import Link from "next/link";
import {
  Loader2,
  Pencil,
  Search,
  Trash2,
  Eye,
  Home as HomeIcon,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog } from "@/components/ui/dialog";
import { PropertyStatusBadge } from "@/components/property/property-status-badge";
import {
  formatArea,
  formatListingPrice,
  formatRelativeTime,
  formatNumber,
  toPersianDigits,
} from "@/lib/format";
import type { PropertyCardDto } from "@/lib/dto";

const TRANSACTION_LABEL: Record<string, string> = {
  SALE: "فروش",
  RENT: "اجاره",
  MORTGAGE: "رهن",
};

/**
 * User listings list — search, rent-aware prices, safe delete.
 */
export function PropertiesTable({
  properties,
}: {
  properties: PropertyCardDto[];
}) {
  const router = useRouter();
  const [query, setQuery] = React.useState("");
  const [confirm, setConfirm] = React.useState<PropertyCardDto | null>(null);
  const [pendingId, setPendingId] = React.useState<string | null>(null);

  const normalized = query.trim();
  const visible = normalized
    ? properties.filter((property) =>
        `${property.title} ${property.city ?? ""} ${property.district ?? ""}`
          .trim()
          .includes(normalized),
      )
    : properties;

  async function remove(slug: string) {
    setPendingId(slug);
    try {
      const res = await fetch(`/api/properties/${slug}`, {
        method: "DELETE",
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(payload?.error?.message ?? "حذف ناموفق بود");
        return;
      }
      toast.success("آگهی با موفقیت حذف شد");
      router.refresh();
    } catch {
      toast.error("خطایی رخ داد.");
    } finally {
      setPendingId(null);
      setConfirm(null);
    }
  }

  return (
    <div className="space-y-3">
      {/* Search */}
      <div className="relative">
        <Search
          className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted"
          aria-hidden="true"
        />
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="جست‌وجو در عنوان، شهر یا محله…"
          aria-label="جست‌وجو در آگهی‌ها"
          className="w-full rounded-card border border-border-soft bg-surface py-2.5 pe-4 ps-10 text-sm text-foreground shadow-card placeholder:text-muted focus-visible:border-secondary focus-visible:outline-2 focus-visible:outline-secondary focus-visible:outline-offset-1"
        />
      </div>

      {visible.length === 0 ? (
        <p className="rounded-card border border-border-soft bg-surface p-8 text-center text-sm text-muted shadow-card">
          {normalized
            ? `آگهی‌ای با عبارت «${normalized}» یافت نشد.`
            : "آگهی‌ای ثبت نشده است."}
        </p>
      ) : (
        <ul className="space-y-2.5">
          {visible.map((property) => {
            const priceLines = formatListingPrice({
              transactionType: property.transactionType,
              price: property.price,
              rent: property.rent,
              deposit: property.deposit,
            });
            return (
              <li key={property.id}>
                <article className="group flex gap-4 rounded-card border border-border-soft bg-surface p-3 shadow-card transition-all hover:-translate-y-px hover:shadow-pop sm:p-4">
                  {/* Thumbnail */}
                  <Link
                    href={`/dashboard/properties/${property.slug}/edit`}
                    className="relative h-20 w-24 shrink-0 overflow-hidden rounded-lg bg-primary-container sm:h-24 sm:w-32"
                    aria-hidden="true"
                    tabIndex={-1}
                  >
                    {property.imageUrl ? (
                      <Image
                        src={property.imageUrl}
                        alt=""
                        fill
                        sizes="(min-width: 640px) 128px, 96px"
                        className="object-cover"
                      />
                    ) : (
                      <span className="flex size-full items-center justify-center text-2xl text-primary-200">
                        <HomeIcon className="size-6" />
                      </span>
                    )}
                  </Link>

                  {/* Details */}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Link
                        href={`/dashboard/properties/${property.slug}/edit`}
                        className="line-clamp-1 text-sm font-bold text-foreground hover:text-secondary"
                      >
                        {property.title}
                      </Link>
                      <PropertyStatusBadge status={property.status} />
                      <Badge variant="secondary">
                        {TRANSACTION_LABEL[property.transactionType] ??
                          property.transactionType}
                      </Badge>
                    </div>
                    {property.city ? (
                      <p className="mt-1 line-clamp-1 text-xs text-muted">
                        {[property.district, property.city]
                          .filter(Boolean)
                          .join("، ")}
                      </p>
                    ) : null}
                    <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-0.5">
                      {priceLines.map((line) => (
                        <span
                          key={line.label}
                          className="text-xs text-muted"
                        >
                          {line.label}:{" "}
                          <span className="font-bold text-primary">
                            {line.value}
                          </span>
                        </span>
                      ))}
                      <span className="text-xs text-muted">
                        {formatArea(property.area)}
                      </span>
                    </p>
                    <p className="mt-1 flex items-center gap-1.5 text-[11px] text-muted">
                      <Eye className="size-3" aria-hidden="true" />
                      {toPersianDigits(formatNumber(property.viewCount))} بازدید
                      <span aria-hidden="true">·</span>
                      {formatRelativeTime(property.createdAt)}
                    </p>
                  </div>

                  {/* Actions */}
                  <div className="flex shrink-0 flex-col justify-center gap-1.5 sm:flex-row sm:items-center">
                    <Button
                      asChild
                      size="sm"
                      variant="outline"
                      aria-label={`ویرایش ${property.title}`}
                    >
                      <Link
                        href={`/dashboard/properties/${property.slug}/edit`}
                      >
                        <Pencil className="size-3.5" aria-hidden="true" />
                        ویرایش
                      </Link>
                    </Button>
                    <Button
                      size="sm"
                      variant="destructive"
                      disabled={pendingId === property.id}
                      onClick={() => setConfirm(property)}
                    >
                      {pendingId === property.id ? (
                        <Loader2
                          className="size-3.5 animate-spin"
                          aria-hidden="true"
                        />
                      ) : (
                        <Trash2 className="size-3.5" aria-hidden="true" />
                      )}
                      حذف
                    </Button>
                  </div>
                </article>
              </li>
            );
          })}
        </ul>
      )}

      <p className="flex items-center gap-1.5 text-xs text-muted">
        {toPersianDigits(visible.length)} از{" "}
        {toPersianDigits(properties.length)} آگهی
      </p>

      {/* Delete confirmation */}
      <Dialog
        open={Boolean(confirm)}
        onOpenChange={(open) => {
          if (!open) setConfirm(null);
        }}
        title="حذف آگهی"
      >
        <div className="space-y-4">
          <p className="text-sm text-muted">
            آیا از حذف دائمی «{confirm?.title}» مطمئن هستید؟ این عمل
            قابل بازگشت نیست و آگهی از همهٔ صفحات حذف می‌شود.
          </p>
          <div className="flex justify-end gap-2">
            <Button
              variant="outline"
              onClick={() => setConfirm(null)}
            >
              انصراف
            </Button>
            <Button
              variant="destructive"
              disabled={pendingId === confirm?.id}
              onClick={() => confirm && void remove(confirm.slug)}
            >
              {pendingId === confirm?.id ? (
                <Loader2
                  className="size-3.5 animate-spin"
                  aria-hidden="true"
                />
              ) : null}
              حذف دائمی
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}
