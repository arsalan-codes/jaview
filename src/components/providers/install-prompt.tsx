"use client";

import * as React from "react";
import { X, Share, Download } from "lucide-react";

/**
 * PWA install hint (docs/pwa.md):
 * - Chromium/Android: the banner appears only after the browser's own
 *   `beforeinstallprompt` fires (feature-detected, never naggy).
 * - iOS Safari: no such event exists — we show a short Share→
 *   «Add to Home Screen» hint instead.
 * A dismissal is remembered; an installed app never sees the banner.
 */
const DISMISS_KEY = "malekano-install-dismissed";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

function isStandalone(): boolean {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    // iOS Safari flag
    (navigator as { standalone?: boolean }).standalone === true
  );
}

function isIos(): boolean {
  if (typeof navigator === "undefined") return false;
  return /iphone|ipad|ipod/i.test(navigator.userAgent);
}

export function InstallPrompt() {
  const [deferred, setDeferred] = React.useState<BeforeInstallPromptEvent | null>(null);
  const [visible, setVisible] = React.useState(false);
  const [installed, setInstalled] = React.useState(false);

  React.useEffect(() => {
    if (isStandalone()) return;
    if (localStorage.getItem(DISMISS_KEY) === "1") return;

    // iOS path: show the hint without the event (async to avoid
    // cascading renders during the mount effect).
    if (isIos()) {
      const timer = window.setTimeout(() => setVisible(true), 0);
      return () => window.clearTimeout(timer);
    }

    function onPrompt(event: Event) {
      event.preventDefault();
      setDeferred(event as BeforeInstallPromptEvent);
      setVisible(true);
    }
    function onInstalled() {
      setInstalled(true);
      setVisible(false);
      localStorage.setItem(DISMISS_KEY, "1");
    }
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (!visible || installed) return null;

  function dismiss() {
    localStorage.setItem(DISMISS_KEY, "1");
    setVisible(false);
  }

  async function install() {
    if (!deferred) return;
    await deferred.prompt();
    const choice = await deferred.userChoice.catch(() => null);
    if (choice?.outcome === "dismissed") dismiss();
    setDeferred(null);
  }

  return (
    <div
      role="dialog"
      aria-label="نصب اپلیکیشن ملکانو"
      className="fixed inset-x-3 bottom-[calc(1rem+env(safe-area-inset-bottom))] z-40 mx-auto flex max-w-md items-center gap-3 rounded-card border border-border-soft bg-surface p-3 shadow-pop"
    >
      <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-accent-600 text-white">
        <Download className="size-5" aria-hidden="true" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-bold text-foreground">نصب ملکانو</p>
        <p className="truncate text-[11px] text-muted">
          {isIos()
            ? "از منوی Share گزینهٔ «Add to Home Screen» را بزنید"
            : "برای دسترسی سریع‌تر، اپ را نصب کنید"}
        </p>
      </div>
      {deferred ? (
        <button
          type="button"
          onClick={install}
          className="shrink-0 rounded-md bg-accent-600 px-3 py-2 text-xs font-bold text-white hover:bg-accent-700"
        >
          نصب
        </button>
      ) : null}
      {isIos() ? (
        <Share className="size-4 shrink-0 text-muted" aria-hidden="true" />
      ) : null}
      <button
        type="button"
        onClick={dismiss}
        aria-label="بستن"
        className="flex size-11 shrink-0 items-center justify-center rounded-md text-muted hover:bg-primary-container hover:text-foreground"
      >
        <X className="size-4" aria-hidden="true" />
      </button>
    </div>
  );
}
