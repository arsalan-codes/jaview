import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

/**
 * tailwind-merge only knows Tailwind's stock font-size scale. The
 * project's fluid display sizes (`--text-display`, `--text-h1`,
 * `--text-h2`, `--text-title`) are custom tokens, so by default
 * `text-h1` was classified as a text *colour* and dropped as soon as
 * a real colour such as `text-foreground` followed it in the same
 * `cn()` call. Headings silently fell back to 16px. Registering the
 * custom sizes keeps them in the font-size group, where they only
 * conflict with other font sizes — never with colours.
 */
const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      "font-size": ["text-display", "text-h1", "text-h2", "text-title"],
    },
  },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
