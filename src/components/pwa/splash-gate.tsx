"use client";

import * as React from "react";

/**
 * PWA entry splash — plays the Jaview logo motion (`/pwa-start.html`,
 * byte-identical copy of the artwork the user provided plus a tiny
 * postMessage bridge) once per standalone cold start:
 *
 *  - only in installed/PWA display modes (`display-mode: standalone`
 *    or iOS `navigator.standalone`) — normal browser tabs never see it;
 *  - `?splash=1` force-previews it anywhere (does not set the session
 *    flag, so reloading replays it);
 *  - `prefers-reduced-motion` skips it entirely (the motion file also
 *    self-finishes instantly, but skipping avoids the flash);
 *  - a sessionStorage guard means in-app navigation never replays it —
 *    only a fresh launch of the installed app does;
 *  - the artwork reads the app theme itself via the
 *    `jaview:theme-change` event on its own window (its ancestor-walk
 *    cannot cross the iframe boundary), so we bridge the current theme
 *    on iframe load and on every `dark` class flip;
 *  - the artwork announces completion through the same postMessage
 *    bridge; a hard fallback timer (motion 5.6s + load buffer) removes
 *    the overlay even if the iframe never signals (e.g. offline first
 *    run before the SW precache is populated);
 *  - a load watchdog fades the overlay early (1.8s) when the artwork
 *    has not painted at all, so a cold offline start never stares at a
 *    blank navy screen;
 *  - the artwork's motion runs on CSS transforms with guarded
 *    per-frame writes (public/pwa-start.html), keeping it smooth on
 *    mid-range phones.
 */

const SPLASH_SRC = "/pwa-start.html";
const SEEN_KEY = "jaview-splash-seen";
/** Artwork duration is 6200ms; add iframe-load + fade headroom. */
const HARD_CAP_MS = 6200 + 2500;
/** If the artwork has not painted by then, fade instead of waiting. */
const LOAD_CAP_MS = 1800;
/** Hold the finished clean logo briefly, then fade the overlay away. */
const HOLD_MS = 450;
const FADE_MS = 450;

type Phase = "idle" | "showing" | "fading";

function isStandalone() {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    // iOS Safari installed-PWA flag.
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function currentTheme(): "dark" | "light" {
  return document.documentElement.classList.contains("dark") ? "dark" : "light";
}

export function SplashGate() {
  const [phase, setPhase] = React.useState<Phase>("idle");
  const [bg, setBg] = React.useState("#101F2A");
  const iframeRef = React.useRef<HTMLIFrameElement | null>(null);
  const timersRef = React.useRef<number[]>([]);
  const loadedRef = React.useRef(false);

  const clearTimers = React.useCallback(() => {
    for (const id of timersRef.current) window.clearTimeout(id);
    timersRef.current = [];
  }, []);

  const fadeOut = React.useCallback(() => {
    clearTimers();
    setPhase((current) => (current === "showing" ? "fading" : current));
    timersRef.current.push(
      window.setTimeout(() => setPhase("idle"), FADE_MS + 60),
    );
  }, [clearTimers]);

  // Decide once on mount whether this launch gets the splash.
  React.useEffect(() => {
    const forced = new URLSearchParams(window.location.search).has("splash");
    if (!forced) {
      if (!isStandalone()) return;
      if (prefersReducedMotion()) return;
      try {
        if (window.sessionStorage.getItem(SEEN_KEY)) return;
        window.sessionStorage.setItem(SEEN_KEY, "1");
      } catch {
        /* storage unavailable (private mode) — still show the splash */
      }
    }
    // The decision needs the browser (query string, sessionStorage), so
    // it can only happen after mount. Deferring the state update out of
    // the effect body keeps React from cascading an extra render pass.
    const id = window.setTimeout(() => {
      setBg(currentTheme() === "dark" ? "#101F2A" : "#F5F5EE");
      setPhase("showing");
    }, 0);
    return () => window.clearTimeout(id);
  }, []);

  // Scroll lock + hard fallback while the splash is up.
  React.useEffect(() => {
    if (phase !== "showing") return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const cap = window.setTimeout(fadeOut, HARD_CAP_MS);
    const loadCap = window.setTimeout(() => {
      if (!loadedRef.current) fadeOut();
    }, LOAD_CAP_MS);
    return () => {
      window.clearTimeout(cap);
      window.clearTimeout(loadCap);
      document.body.style.overflow = previous;
    };
  }, [phase, fadeOut]);

  // Completion signal from the artwork (postMessage bridge in the copy).
  React.useEffect(() => {
    if (phase !== "showing") return;
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      if ((event.data as { type?: string } | null)?.type === "jaview:intro-complete") {
        const hold = window.setTimeout(fadeOut, HOLD_MS);
        timersRef.current.push(hold);
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [phase, fadeOut]);

  // Bridge the app theme into the artwork (iframe load + live flips).
  const syncTheme = React.useCallback(() => {
    const frame = iframeRef.current?.contentWindow;
    if (!frame) return;
    frame.dispatchEvent(
      new CustomEvent("jaview:theme-change", { detail: { theme: currentTheme() } }),
    );
  }, []);

  React.useEffect(() => {
    if (phase === "idle") return;
    const observer = new MutationObserver(syncTheme);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });
    return () => observer.disconnect();
  }, [phase, syncTheme]);

  if (phase === "idle") return null;

  return (
    <div
      className="fixed inset-0 z-[100]"
      style={{
        backgroundColor: bg,
        opacity: phase === "fading" ? 0 : 1,
        transition: `opacity ${FADE_MS}ms ease`,
      }}
      aria-hidden={phase === "fading" || undefined}
    >
      <iframe
        ref={iframeRef}
        src={SPLASH_SRC}
        title="لوگوموشن جاویو"
        onLoad={() => {
          loadedRef.current = true;
          syncTheme();
        }}
        className="h-full w-full border-0"
        // The artwork is self-voicing via its own aria-label; keep the
        // overlay from stealing focus from the real page beneath.
        tabIndex={-1}
      />
    </div>
  );
}
