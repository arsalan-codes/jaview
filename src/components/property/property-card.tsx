"use client";

import { Heart } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import * as React from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { transactionBadgeClass } from "@/config/catalog";
import {
  formatArea,
  formatJalaliDate,
  formatNumber,
  formatPrice,
} from "@/lib/format";
import type { PropertyCardDto } from "@/lib/dto";
import { cn } from "@/lib/utils";

/**
 * Property card (spec §9) — used in home sections and the
 * listing grid. Favorite state is controlled by the parent so
 * server-rendered pages work without client JS.
 */

function FavoriteButton({
  propertyId,
  initialFavorite,
}: {
  propertyId: string;
  initialFavorite?: boolean;
}) {
  const [favorite, setFavorite] = React.useState(Boolean(initialFavorite));
  const [pending, setPending] = React.useState(false);

  // Parents that know the state pass `isFavorite`; when they don't
  // (home sections, similar listings, dashboard favorites grid) the
  // button syncs once on mount so an already-saved listing never
  // shows a hollow heart or fails silently with a 409.
  const unknownState = initialFavorite === undefined;
  React.useEffect(() => {
    if (!unknownState) return;
    let cancelled = false;
    void fetch(`/api/favorites/check?id=${propertyId}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((payload) => {
        if (!cancelled && payload && typeof payload.isFavorite === "boolean") {
          setFavorite(payload.isFavorite);
        }
      })
      .catch(() => {
        /* guest or network error — keep the visual default */
      });
    return () => {
      cancelled = true;
    };
  }, [unknownState, propertyId]);

  async function toggle() {
    if (pending) return;
    setPending(true);
    try {
      const method = favorite ? "DELETE" : "POST";
      const res = await fetch(
        method === "DELETE"
          ? `/api/favorites/${propertyId}`
          : "/api/favorites",
        {
          method,
          headers: { "Content-Type": "application/json" },
          body: method === "POST" ? JSON.stringify({ propertyId }) : undefined,
        },
      );
      if (res.ok) {
        setFavorite(!favorite);
      } else if (res.status === 409) {
        // Server says it is already saved — adopt that state.
        setFavorite(true);
      } else if (res.status === 404) {
        // Server says it is not saved — adopt that state.
        setFavorite(false);
      }
    } catch {
      // Network error — state stays unchanged.
    } finally {
      setPending(false);
    }
  }

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      onClick={(event) => {
        event.preventDefault();
        event.stopPropagation();
        void toggle();
      }}
      aria-label={favorite ? "حذف از علاقه‌مندی‌ها" : "افزودن به علاقه‌مندی‌ها"}
      aria-pressed={favorite}
      className={cn(
        "absolute end-2 top-2 z-10 rounded-full bg-surface/90 shadow-sm backdrop-blur",
        favorite ? "text-danger" : "text-muted",
      )}
    >
      <Heart
        className={cn("size-4", favorite && "fill-danger")}
        aria-hidden="true"
      />
    </Button>
  );
}

export function PropertyCard({
  property,
  isFavorite,
  showFavorite = true,
}: {
  property: PropertyCardDto;
  isFavorite?: boolean;
  showFavorite?: boolean;
}) {
  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-card border border-border-soft bg-surface shadow-card transition-[box-shadow,transform] duration-[var(--motion-duration-fast)] hover:shadow-pop hover:-translate-y-0.5">
      <Link
        href={`/properties/${property.slug}`}
        className="flex h-full flex-col"
        aria-label={property.title}
      >
        {/* Image */}
        <div className="relative aspect-[4/3] overflow-hidden bg-primary-container">
          {property.imageUrl ? (
            <Image
              src={property.imageUrl}
              alt={property.imageAlt ?? property.title}
              fill
              sizes="(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 100vw"
              className="object-cover transition-transform duration-300 group-hover:scale-105"
              loading="lazy"
            />
          ) : (
            <div className="flex size-full items-center justify-center bg-primary-container">
              <span className="text-4xl text-primary-200">🏠</span>
            </div>
          )}
          <Badge
            className={cn(
              "absolute bottom-2 start-2",
              transactionBadgeClass(property.transactionType),
            )}
          >
            {property.transactionType === "SALE"
              ? "فروش"
              : property.transactionType === "RENT"
                ? "اجاره"
                : "رهن"}
          </Badge>
          {/* Seeded listings are sample data — say so on the card, not
              only in the description (LEGAL-01). */}
          {property.isDemo ? (
            <Badge
              variant="warning"
              className="absolute start-2 top-2 shadow-sm"
              title="این آگهی بخشی از دادهٔ نمایشی سایت است."
            >
              نمونه
            </Badge>
          ) : null}
          {showFavorite ? (
            <FavoriteButton
              propertyId={property.id}
              initialFavorite={isFavorite}
            />
          ) : null}
        </div>

        {/* Body */}
        <div className="flex flex-1 flex-col gap-2 p-3">
          <h3 className="font-display line-clamp-2 min-h-10 text-sm font-bold text-foreground">
            {property.title}
          </h3>

          <p className="flex items-center gap-1 text-xs text-muted">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="size-3.5 shrink-0"
              aria-hidden="true"
            >
              <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
              <circle cx="12" cy="10" r="3" />
            </svg>
            {property.district
              ? `${property.district} - ${property.city}`
              : property.city ?? "—"}
          </p>

          <div className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted">
            <span>{formatArea(property.area)}</span>
            <span aria-hidden="true">•</span>
            <span>{formatNumber(property.bedrooms)} خواب</span>
            <span aria-hidden="true">•</span>
            <span>{formatNumber(property.parking)} پارکینگ</span>
          </div>

          <div className="flex items-end justify-between border-t border-border-soft pt-2">
            <div className="leading-tight">
              {/* Rentals and mortgage listings carry deposit/rent instead of
                  a sale price — a zero price line is never shown. */}
              {Number(property.price) > 0 ? (
                <p className="text-base font-extrabold text-primary">
                  {formatPrice(property.price)}
                </p>
              ) : null}
              {property.deposit ? (
                <p className="text-[11px] text-muted">
                  ودیعه: {formatPrice(property.deposit)}
                </p>
              ) : null}
              {property.rent ? (
                <p className="text-[11px] text-muted">
                  اجارهٔ ماهانه: {formatPrice(property.rent)}
                </p>
              ) : null}
            </div>
            {/* Jalali date instead of relative time: the listing pages are
                cached, so a relative timestamp frozen at build would read
                wrong («۱۲ ساعت پیش» forever). */}
            <p className="text-[10px] text-muted">
              {formatJalaliDate(property.createdAt)}
            </p>
          </div>
        </div>
      </Link>
    </article>
  );
}

export function PropertyCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-card border border-border-soft bg-surface shadow-card">
      <Skeleton className="aspect-[4/3] rounded-none" />
      <div className="flex flex-col gap-2 p-3">
        <Skeleton className="h-4 w-3/4" />
        <Skeleton className="h-3 w-1/2" />
        <Skeleton className="h-3 w-2/3" />
        <div className="flex items-center justify-between pt-2">
          <Skeleton className="h-5 w-24" />
          <Skeleton className="h-3 w-12" />
        </div>
      </div>
    </div>
  );
}
