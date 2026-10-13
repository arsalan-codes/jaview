"use client";

import { ChevronRight, X, ZoomIn } from "lucide-react";
import Image from "next/image";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * Property gallery (spec §10):
 * main image, thumbnails, lightbox, fullscreen and
 * swipe navigation on mobile.
 */

type GalleryProps = {
  images: { url: string; alt: string | null }[];
  title: string;
};

export function PropertyGallery({ images, title }: GalleryProps) {
  const [index, setIndex] = React.useState(0);
  const [lightboxOpen, setLightboxOpen] = React.useState(false);
  const lightboxRef = React.useRef<HTMLDivElement>(null);
  const lightboxTriggerRef = React.useRef<HTMLButtonElement>(null);
  const wasOpenRef = React.useRef(false);

  const current = images[index] ?? null;

  // Focus management: on open, focus the dialog; Tab cycles inside it;
  // Escape closes and focus returns to the opener. Body scroll locks
  // while open (WCAG 2.4.3 / modal dialog expectations).
  React.useEffect(() => {
    if (!lightboxOpen) {
      if (wasOpenRef.current) {
        wasOpenRef.current = false;
        lightboxTriggerRef.current?.focus();
        document.body.style.overflow = "";
      }
      return;
    }
    wasOpenRef.current = true;
    document.body.style.overflow = "hidden";
    const dialog = lightboxRef.current;
    dialog?.focus();

    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setLightboxOpen(false);
      if (event.key === "ArrowLeft") {
        setIndex((prev) => Math.min(images.length - 1, prev + 1));
      }
      if (event.key === "ArrowRight") {
        setIndex((prev) => Math.max(0, prev - 1));
      }
      if (event.key === "Tab" && dialog) {
        const focusables = Array.from(
          dialog.querySelectorAll<HTMLElement>(
            "button, [href], [tabindex]:not([tabindex='-1'])",
          ),
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lightboxOpen, images.length]);

  // Swipe navigation on touch devices.
  const touchStartX = React.useRef<number | null>(null);
  function onTouchStart(event: React.TouchEvent) {
    touchStartX.current = event.touches[0]?.clientX ?? null;
  }
  function onTouchEnd(event: React.TouchEvent) {
    if (touchStartX.current === null) return;
    const delta =
      (event.changedTouches[0]?.clientX ?? 0) - touchStartX.current;
    if (Math.abs(delta) > 40) {
      setIndex((prev) => {
        if (delta < 0) return Math.min(images.length - 1, prev + 1);
        return Math.max(0, prev - 1);
      });
    }
    touchStartX.current = null;
  }

  if (!current) {
    return (
      <div className="flex aspect-[4/3] items-center justify-center rounded-card bg-primary-container text-muted">
        تصویری در دسترس نیست
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      {/* Main image */}
      <div
        className="relative aspect-[4/3] overflow-hidden rounded-card bg-primary-container"
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
      >
        <Image
          src={current.url}
          alt={current.alt ?? title}
          fill
          priority={index === 0}
          sizes="(min-width: 1024px) 66vw, 100vw"
          className="object-cover"
        />
        <div className="absolute bottom-2 start-2 rounded-md bg-black/55 px-2 py-0.5 text-[11px] text-white">
          {index + 1} / {images.length}
        </div>
        <button
          ref={lightboxTriggerRef}
          type="button"
          className="absolute left-2 top-2 inline-flex size-11 items-center justify-center rounded-lg bg-surface/90 text-foreground shadow-card transition-colors hover:bg-surface"
          onClick={() => setLightboxOpen(true)}
          aria-label="باز کردن در نمایش بزرگ"
          aria-haspopup="dialog"
        >
          <ZoomIn className="size-4" aria-hidden="true" />
        </button>
      </div>

      {/* Thumbnails */}
      {images.length > 1 ? (
        <div
          dir="ltr"
          className="flex gap-2 overflow-x-auto no-scrollbar pb-1"
          role="tablist"
          aria-label="تصاویر ملک"
        >
          {images.map((image, thumbIndex) => (
            <button
              key={image.url}
              type="button"
              role="tab"
              aria-selected={thumbIndex === index}
              aria-label={`تصویر ${thumbIndex + 1}`}
              onClick={() => setIndex(thumbIndex)}
              className={cn(
                "relative h-16 w-20 shrink-0 overflow-hidden rounded-md border-2 transition-colors",
                thumbIndex === index
                  ? "border-accent-600"
                  : "border-border-soft hover:border-primary-container",
              )}
            >
              <Image
                src={image.url}
                alt={image.alt ?? title}
                fill
                sizes="80px"
                className="object-cover"
                loading="lazy"
              />
            </button>
          ))}
        </div>
      ) : null}

      {/* Lightbox */}
      {lightboxOpen ? (
        <div
          ref={lightboxRef}
          tabIndex={-1}
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/90 p-4 outline-none"
          role="dialog"
          aria-modal="true"
          aria-label={`نمایش بزرگ تصویر — ${title}`}
          onClick={() => setLightboxOpen(false)}
        >
          <button
            type="button"
            className="absolute left-3 top-3 flex size-11 items-center justify-center rounded-lg bg-white/10 text-white hover:bg-white/20"
            aria-label="بستن"
          >
            <X className="size-5" aria-hidden="true" />
          </button>
          <button
            type="button"
            className="absolute right-2 top-1/2 flex size-11 -translate-y-1/2 items-center justify-center rounded-lg bg-white/10 text-white hover:bg-white/20"
            aria-label="تصویر قبلی"
            onClick={(event) => {
              event.stopPropagation();
              setIndex((prev) => Math.max(0, prev - 1));
            }}
          >
            <ChevronRight className="size-5" aria-hidden="true" />
          </button>
          <button
            type="button"
            className="absolute left-2 top-1/2 flex size-11 -translate-y-1/2 items-center justify-center rounded-lg bg-white/10 text-white hover:bg-white/20"
            aria-label="تصویر بعدی"
            onClick={(event) => {
              event.stopPropagation();
              setIndex((prev) =>
                Math.min(images.length - 1, prev + 1),
              );
            }}
          >
            <ChevronRight className="size-5 rotate-180" aria-hidden="true" />
          </button>
          <div
            className="relative h-[85vh] w-[90vw] max-w-5xl"
            onClick={(event) => event.stopPropagation()}
          >
            <Image
              src={current.url}
              alt={current.alt ?? title}
              fill
              sizes="90vw"
              className="object-contain"
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}
