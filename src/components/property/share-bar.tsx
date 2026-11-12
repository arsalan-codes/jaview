"use client";

import { ShareDialog } from "@/components/property/share-dialog";
import type { ShareListing } from "@/lib/share-template";

/**
 * The listing share control — a thin wrapper around the share dialog.
 *
 * The dialog is the whole feature now: the row renders one modern
 * trigger button (icon + label), the mobile contact bar a compact
 * 44px circle, and both open the same template preview + channels
 * (Telegram, WhatsApp, Instagram, SMS, clipboard, OS sheet). The
 * previous row of direct intent circles is retired: it clipped its
 * label at 44px, could not reach Instagram/SMS at all and sent only
 * a bare title instead of the full listing.
 */

type ShareBarProps = {
  listing: ShareListing;
  /** Absolute canonical URL of the listing. */
  url: string;
  imageUrl?: string | null;
  compact?: boolean;
  className?: string;
};

export function ShareBar({
  listing,
  url,
  imageUrl,
  compact = false,
  className,
}: ShareBarProps) {
  return (
    <ShareDialog
      listing={listing}
      url={url}
      imageUrl={imageUrl}
      compact={compact}
      className={className}
    />
  );
}
