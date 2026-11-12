"use client";

import * as React from "react";
import Image from "next/image";
import { toast } from "sonner";
import { Check, Copy, MessageSquare, Send, Share2, Smartphone } from "lucide-react";

import { Dialog } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import {
  TelegramIcon,
  WhatsAppIcon,
  InstagramIcon,
} from "@/components/layout/social-icons";
import { labelOf, PROPERTY_TYPES, TRANSACTION_TYPES } from "@/config/catalog";
import { formatArea, formatNumber, toPersianDigits } from "@/lib/format";
import {
  buildListingShareText,
  shareAmenityLabels,
  type ShareListing,
} from "@/lib/share-template";
import { cn } from "@/lib/utils";

/**
 * The listing share dialog — the "message template" for sending a
 * listing through the messaging networks the site supports
 * (Telegram, WhatsApp, Instagram, SMS) plus clipboard and the OS
 * share sheet.
 *
 * Two halves:
 * 1. A rendered preview of the exact message the recipient gets:
 *    cover image, transaction badge, transaction-aware price lines,
 *    spec chips, location, amenities, agent contact and the canonical
 *    link — the same facts the listing page shows, never invented.
 * 2. The channels themselves. Telegram/WhatsApp open their web share
 *    intents with the templated text (their apps render the site's OG
 *    image automatically from the link). Instagram has no web intent,
 *    so it rides the Web Share Level 2 file path — the fetched cover
 *    image becomes a File and the OS sheet offers Instagram; where
 *    that is unavailable we fall back to download + copy + guide.
 */

type ShareDialogProps = {
  listing: ShareListing;
  /** Absolute canonical URL of the listing (goes inside the message). */
  url: string;
  /** First cover image URL — attached as a file where possible. */
  imageUrl?: string | null;
  /** Full row trigger (default) or the compact 44px circle. */
  compact?: boolean;
  className?: string;
};

type ChannelIcon = React.ComponentType<{ className?: string }>;

async function fetchImageFile(
  imageUrl: string,
): Promise<File | null> {
  try {
    const response = await fetch(imageUrl, { credentials: "same-origin" });
    if (!response.ok) return null;
    const blob = await response.blob();
    if (!blob.type.startsWith("image/")) return null;
    const extension = blob.type.includes("png")
      ? "png"
      : blob.type.includes("webp")
        ? "webp"
        : "jpg";
    return new File([blob], `jaview-listing.${extension}`, {
      type: blob.type,
    });
  } catch {
    return null;
  }
}

/** iOS requires `sms:&body=` while Android/Windows want `sms:?body=`. */
function smsHref(text: string): string {
  const ios =
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const encoded = encodeURIComponent(text);
  return ios ? `sms:&body=${encoded}` : `sms:?body=${encoded}`;
}

async function copyText(text: string, successMessage: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(successMessage);
    return true;
  } catch {
    toast.error("کپی نشد؛ متن را دستی انتخاب و کپی کنید.");
    return false;
  }
}

export function ShareDialog({
  listing,
  url,
  imageUrl,
  compact = false,
  className,
}: ShareDialogProps) {
  const [copied, setCopied] = React.useState(false);

  const shareText = React.useMemo(
    () => buildListingShareText(listing, url),
    [listing, url],
  );

  /** OS share sheet — with the cover file when the platform allows it. */
  async function nativeShare() {
    if (typeof navigator.share !== "function") {
      await copyText(shareText, "متن آگهی کپی شد.");
      return;
    }
    try {
      const file = imageUrl ? await fetchImageFile(imageUrl) : null;
      const withFile = { title: listing.title, text: shareText, url, ...(file ? { files: [file] } : {}) };
      const payload =
        file && navigator.canShare?.(withFile) ? withFile : { title: listing.title, text: shareText, url };
      await navigator.share(payload);
    } catch (error) {
      if ((error as Error)?.name !== "AbortError") {
        toast.error("اشتراک‌گذاری انجام نشد.");
      }
    }
  }

  /**
   * Instagram — no web share intent exists, so the image rides the
   * OS share sheet (Web Share Level 2). Without file-share support:
   * copy the text, download the cover and open Instagram with a guide.
   */
  async function shareToInstagram() {
    if (typeof navigator.share === "function") {
      try {
        const file = imageUrl ? await fetchImageFile(imageUrl) : null;
        const payload = { text: shareText, ...(file ? { files: [file] } : {}) };
        if (navigator.canShare?.(payload)) {
          await navigator.share(payload);
          return;
        }
        // Sheet exists but refuses files — still better than nothing.
        if (navigator.canShare?.({ text: shareText })) {
          await navigator.share({ text: shareText });
          return;
        }
      } catch (error) {
        if ((error as Error)?.name === "AbortError") return;
      }
    }
    const copiedOk = await copyText(
      shareText,
      "متن آگهی کپی شد؛ در استوری یا دایرکت پیست کنید.",
    );
    if (!copiedOk) return;
    if (imageUrl) {
      const anchor = document.createElement("a");
      anchor.href = imageUrl;
      anchor.download = "jaview-listing.jpg";
      anchor.rel = "noopener";
      anchor.click();
    }
    window.open("https://www.instagram.com/", "_blank", "noopener,noreferrer");
    toast.info("تصویر دانلود شد — آن را به پیام اینستاگرام پیوست کنید.");
  }

  const channels: Array<{
    key: string;
    label: string;
    href?: string;
    onClick?: () => void | Promise<void>;
    Icon: ChannelIcon;
    hover: string;
  }> = [
    {
      key: "telegram",
      label: "تلگرام",
      href: `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(shareText)}`,
      onClick: undefined,
      Icon: TelegramIcon,
      hover: "hover:border-[#229ED9]/40 hover:text-[#229ED9]",
    },
    {
      key: "whatsapp",
      label: "واتس‌اپ",
      href: `https://api.whatsapp.com/send?text=${encodeURIComponent(shareText)}`,
      onClick: undefined,
      Icon: WhatsAppIcon,
      hover: "hover:border-green-600/40 hover:text-green-600",
    },
    {
      key: "instagram",
      label: "اینستاگرام",
      onClick: shareToInstagram,
      Icon: InstagramIcon,
      hover: "hover:border-pink-600/40 hover:text-pink-600",
    },
    {
      key: "sms",
      label: "پیامک",
      onClick: () => window.location.assign(smsHref(shareText)),
      Icon: Smartphone,
      hover: "hover:border-primary/40 hover:text-primary",
    },
    {
      key: "copy",
      label: "کپی متن",
      onClick: () =>
        copyText(shareText, "متن کامل آگهی کپی شد.").then(() => {
          setCopied(true);
          window.setTimeout(() => setCopied(false), 2000);
        }),
      Icon: Copy,
      hover: "hover:border-accent-600/40 hover:text-accent-600",
    },
    {
      key: "native",
      label: "اشتراک سیستمی",
      onClick: nativeShare,
      Icon: Share2,
      hover: "hover:border-primary/40 hover:text-primary",
    },
  ];

  const amenities = shareAmenityLabels(listing);
  const priceSummaryLine = shareText
    .split("\n")
    .find((line) => line.startsWith("🏷️"));

  return (
    <Dialog
      title="اشتراک‌گذاری آگهی"
      titleClassName="px-5 pt-4 pe-16 text-base"
      className={cn(
        "max-w-md max-h-[90dvh] overflow-y-auto rounded-card p-0",
        className,
      )}
      trigger={
        compact ? (
          <button
            type="button"
            aria-label="اشتراک‌گذاری آگهی"
            className={cn(
              "flex size-11 shrink-0 items-center justify-center rounded-full border border-border-soft bg-surface text-muted shadow-card transition-colors hover:bg-surface-container-high hover:text-secondary",
              className,
            )}
          >
            <Share2 className="size-5" aria-hidden="true" />
          </button>
        ) : (
          <button
            type="button"
            className={cn(
              "inline-flex h-11 min-w-11 items-center gap-2 rounded-full border border-border-soft bg-surface px-4 text-sm font-bold text-foreground shadow-card transition-colors hover:bg-surface-container-high hover:text-secondary",
              className,
            )}
          >
            <Share2 className="size-5 text-secondary" aria-hidden="true" />
            اشتراک‌گذاری
          </button>
        )
      }
    >
      {/* ---- The message template, rendered as it will be received ---- */}
      <figure className="border-y border-border-soft bg-surface-container">
        <div className="relative aspect-[16/9] w-full overflow-hidden bg-surface-container-high">
          {imageUrl ? (
            <Image
              src={imageUrl}
              alt={listing.title}
              fill
              sizes="(max-width: 448px) 100vw, 448px"
              className="object-cover"
            />
          ) : (
            <div
              className="flex h-full items-center justify-center text-muted"
              aria-hidden="true"
            >
              <Send className="size-8" />
            </div>
          )}
        </div>
        <figcaption className="space-y-2.5 p-5">
          <div className="flex flex-wrap items-center gap-2">
            <Badge>{labelOf(TRANSACTION_TYPES, listing.transactionType)}</Badge>
            <Badge variant="secondary">
              {labelOf(PROPERTY_TYPES, listing.propertyType)}
            </Badge>
          </div>
          <p className="text-sm font-extrabold leading-6 text-foreground">
            {listing.title}
          </p>
          {priceSummaryLine ? (
            <p className="text-sm font-bold text-primary">{priceSummaryLine}</p>
          ) : null}
          <p className="flex flex-wrap items-center gap-1.5 text-xs text-muted">
            {formatArea(listing.area)}
            {listing.bedrooms
              ? ` · ${toPersianDigits(formatNumber(listing.bedrooms))} خواب`
              : ""}
            {listing.parking
              ? ` · ${toPersianDigits(formatNumber(listing.parking))} پارکینگ`
              : ""}
            {[listing.city, listing.district, listing.neighborhood]
              .filter(Boolean)
              .join("، ")
              ? ` · ${[listing.city, listing.district, listing.neighborhood].filter(Boolean).join("، ")}`
              : ""}
          </p>
          {amenities.length > 0 ? (
            <ul className="flex flex-wrap gap-1.5">
              {amenities.slice(0, 5).map((amenity) => (
                <li
                  key={amenity}
                  className="rounded-full bg-surface px-2.5 py-1 text-[11px] text-foreground shadow-card"
                >
                  {amenity}
                </li>
              ))}
              {amenities.length > 5 ? (
                <li className="rounded-full bg-surface px-2.5 py-1 text-[11px] text-muted shadow-card">
                  +{toPersianDigits(amenities.length - 5)}
                </li>
              ) : null}
            </ul>
          ) : null}
          <p dir="ltr" className="truncate text-start text-[11px] text-muted">
            {url}
          </p>
          {listing.agent ? (
            <p className="border-t border-border-soft pt-2.5 text-[11px] text-muted">
              {listing.agent.officeName || listing.agent.name}
              {listing.agent.phone
                ? ` · ${toPersianDigits(listing.agent.phone)}`
                : ""}
            </p>
          ) : null}
        </figcaption>
      </figure>

      {/* ---- Channels ---- */}
      <div className="p-5 pt-4">
        <p className="mb-3 flex items-center gap-1.5 text-xs text-muted">
          <MessageSquare className="size-3.5" aria-hidden="true" />
          ارسال از طریق
        </p>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {channels.map(({ key, label, href, onClick, Icon, hover }) =>
            href ? (
              <a
                key={key}
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                className={cn(
                  "flex h-11 items-center justify-center gap-2 rounded-xl border border-border-soft bg-surface text-sm font-bold text-foreground shadow-card transition-colors hover:bg-surface-container-high",
                  hover,
                )}
              >
                <Icon className="size-4.5" />
                {label}
              </a>
            ) : (
              <button
                key={key}
                type="button"
                onClick={onClick}
                className={cn(
                  "flex h-11 items-center justify-center gap-2 rounded-xl border border-border-soft bg-surface text-sm font-bold text-foreground shadow-card transition-colors hover:bg-surface-container-high",
                  hover,
                )}
              >
                {key === "copy" && copied ? (
                  <Check className="size-4.5 text-success" aria-hidden="true" />
                ) : (
                  <Icon className="size-4.5" />
                )}
                {label}
              </button>
            ),
          )}
        </div>

        {/* Raw text — what the recipient actually reads */}
        <details className="group mt-4">
          <summary className="flex h-9 cursor-pointer list-none items-center gap-1.5 text-xs font-bold text-secondary [&::-webkit-details-marker]:hidden">
            <Send className="size-3.5" aria-hidden="true" />
            متن پیام
            <span className="text-muted group-open:hidden">(نمایش)</span>
            <span className="hidden group-open:inline">(بستن)</span>
          </summary>
          <pre className="mt-2 max-h-44 overflow-y-auto whitespace-pre-wrap rounded-xl bg-surface-container p-3 text-[11px] leading-6 text-foreground" dir="rtl">
            {shareText}
          </pre>
        </details>
      </div>
    </Dialog>
  );
}
