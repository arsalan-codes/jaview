"use client";

import * as React from "react";
import { toast } from "sonner";
import { Check, Link2, Share2 } from "lucide-react";

import {
  TelegramIcon,
  WhatsAppIcon,
  XIcon,
} from "@/components/layout/social-icons";
import { cn } from "@/lib/utils";

/**
 * Listing share bar — sends the listing to Telegram, WhatsApp, X or
 * the device's native share sheet (covers Instagram, SMS, email, …).
 *
 * The shared URL is the canonical listing URL handed down from the
 * server page (`getBaseUrl()`), so what lands in a chat is always the
 * crawlable address, never a `?ref=` variant. Intent links are plain
 * anchors — navigation, not XHR — so they work without JS and are not
 * affected by the site's CSP.
 */

type ShareBarProps = {
  /** Absolute canonical URL of the listing. */
  url: string;
  /** Listing title — becomes the prefilled message text. */
  title: string;
  /** Compact single-button mode for the mobile sticky contact bar. */
  compact?: boolean;
  className?: string;
};

/** Shared pill treatment: 44×44 touch target, quiet until hovered. */
const SHARE_CONTROL =
  "flex size-11 items-center justify-center rounded-full border border-border-soft bg-surface text-muted shadow-card transition-colors hover:bg-surface-container-high";

const noopSubscribe = () => () => {};

/**
 * Whether this environment can actually open a share sheet with the
 * listing payload. iOS Safari ≥12.2 ships navigator.share;
 * navigator.canShare guards the payload it can carry. Checked on the
 * client only — the server snapshot is always false, so the button
 * simply appears after hydration (no mismatch, no effect).
 */
function supportsNativeShare(title: string, url: string): boolean {
  try {
    if (typeof navigator?.share !== "function") return false;
    return typeof navigator.canShare === "function"
      ? navigator.canShare({ title, url })
      : true;
  } catch {
    return false;
  }
}

function encode(text: string) {
  return encodeURIComponent(text);
}

export function ShareBar({ url, title, compact = false, className }: ShareBarProps) {
  const getNativeShare = React.useCallback(
    () => supportsNativeShare(title, url),
    [title, url],
  );
  const nativeShare = React.useSyncExternalStore(
    noopSubscribe,
    getNativeShare,
    () => false,
  );
  const [copied, setCopied] = React.useState(false);

  const shareText = `${title} — ${url}`;

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      // Clipboard permission denied — a visible selection of the URL is
      // still better than a silent failure.
      toast.error("کپی نشد؛ آدرس صفحه را دستی کپی کنید.");
      return;
    }
    setCopied(true);
    toast.success("لینک آگهی کپی شد.");
    window.setTimeout(() => setCopied(false), 2000);
  }

  async function nativeShareClick() {
    try {
      await navigator.share({ title, url });
    } catch (error) {
      // AbortError = the user closed the sheet — not a failure.
      if ((error as Error)?.name !== "AbortError") {
        toast.error("اشتراک‌گذاری انجام نشد.");
      }
    }
  }

  if (compact) {
    // One button for the mobile contact bar: native sheet where it
    // exists, otherwise copy + toast (the common desktop fallback).
    return (
      <button
        type="button"
        onClick={nativeShare ? nativeShareClick : copyLink}
        aria-label="اشتراک‌گذاری آگهی"
        className={cn(
          SHARE_CONTROL,
          "shrink-0 hover:text-secondary",
          className,
        )}
      >
        <Share2 className="size-5" aria-hidden="true" />
      </button>
    );
  }

  const intents = [
    {
      key: "telegram",
      label: "اشتراک‌گذاری در تلگرام",
      href: `https://t.me/share/url?url=${encode(url)}&text=${encode(title)}`,
      hover: "hover:text-[#229ED9]",
      Icon: TelegramIcon,
    },
    {
      key: "whatsapp",
      label: "اشتراک‌گذاری در واتس‌اپ",
      href: `https://api.whatsapp.com/send?text=${encode(shareText)}`,
      hover: "hover:text-green-600",
      Icon: WhatsAppIcon,
    },
    {
      key: "x",
      label: "اشتراک‌گذاری در ایکس",
      href: `https://twitter.com/intent/tweet?text=${encode(title)}&url=${encode(url)}`,
      hover: "hover:text-foreground",
      Icon: XIcon,
    },
  ] as const;

  return (
    <nav
      aria-label="اشتراک‌گذاری آگهی"
      className={cn("flex flex-wrap items-center gap-2", className)}
    >
      {nativeShare ? (
        <button
          type="button"
          onClick={nativeShareClick}
          className={cn(
            SHARE_CONTROL,
            "gap-2 pe-4 ps-3 text-sm font-bold hover:text-secondary",
          )}
        >
          <Share2 className="size-5" aria-hidden="true" />
          اشتراک‌گذاری
        </button>
      ) : null}

      {intents.map(({ key, label, href, hover, Icon }) => (
        <a
          key={key}
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={label}
          className={cn(SHARE_CONTROL, hover)}
        >
          <Icon className="size-5" />
        </a>
      ))}

      <button
        type="button"
        onClick={copyLink}
        aria-label="کپی لینک آگهی"
        className={cn(SHARE_CONTROL, "hover:text-secondary")}
      >
        {copied ? (
          <Check className="size-5 text-success" aria-hidden="true" />
        ) : (
          <Link2 className="size-5" aria-hidden="true" />
        )}
      </button>
    </nav>
  );
}
