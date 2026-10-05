"use client";

import { Moon, Sun } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

const STORAGE_KEY = "amlakplus-theme";

/**
 * Light / dark theme toggle (M3-inspired theming).
 *
 * Theme is a class on <html> (`.dark`). Semantic tokens are CSS variables
 * that flip, so every surface follows automatically. The choice persists in
 * localStorage; the initial (pre-hydration) value is applied by an inline
 * script in the root layout to avoid a flash of the wrong theme.
 */
export function ThemeToggle({
  className,
}: {
  className?: string;
}) {
  const [dark, setDark] = useState<boolean | null>(null);

  useEffect(() => {
    setDark(document.documentElement.classList.contains("dark"));
  }, []);

  const toggle = useCallback(() => {
    const next = !document.documentElement.classList.contains("dark");
    document.documentElement.classList.toggle("dark", next);
    try {
      localStorage.setItem(STORAGE_KEY, next ? "dark" : "light");
    } catch {
      /* storage unavailable (private mode) — session-only */
    }
    setDark(next);
  }, []);

  return (
    <button
      type="button"
      onClick={toggle}
      className={className}
      aria-label={dark ? "تغییر به تم روشن" : "تغییر به تم تاریک"}
      aria-pressed={dark ?? undefined}
      title={dark ? "تم روشن" : "تم تاریک"}
    >
      {dark ? (
        <Sun className="size-4" aria-hidden="true" />
      ) : (
        <Moon className="size-4" aria-hidden="true" />
      )}
    </button>
  );
}
