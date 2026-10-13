"use client";

import * as React from "react";

import { cn } from "@/lib/utils";

function Textarea({
  className,
  ...props
}: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={cn(
        "flex min-h-20 w-full rounded-input border border-outline-variant bg-surface px-3.5 py-2.5 text-base leading-7 text-foreground transition-[color,border-color,box-shadow] duration-[var(--motion-duration-fast)]",
        "placeholder:text-muted/70 hover:border-outline",
        "focus-visible:border-secondary focus-visible:outline-2 focus-visible:outline-secondary focus-visible:outline-offset-1",
        "disabled:cursor-not-allowed disabled:opacity-50",
        className,
      )}
      {...props}
    />
  );
}

export { Textarea };
