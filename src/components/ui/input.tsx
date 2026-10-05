import * as React from "react";

import { cn } from "@/lib/utils";

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      className={cn(
        "flex h-10 w-full rounded-md border border-outline-variant bg-surface px-3 text-sm text-foreground transition-colors",
        "placeholder:text-muted/70 hover:border-outline",
        "focus-visible:border-secondary focus-visible:outline-2 focus-visible:outline-secondary focus-visible:outline-offset-1",
        "disabled:cursor-not-allowed disabled:opacity-50",
        "file:mr-3 file:border-0 file:bg-primary-container file:px-3 file:py-1 file:text-xs file:font-medium file:text-primary",
        className,
      )}
      {...props}
    />
  );
}

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      className={cn(
        "flex min-h-24 w-full rounded-md border border-outline-variant bg-surface px-3 py-2 text-sm text-foreground transition-colors",
        "placeholder:text-muted/70 hover:border-outline",
        "focus-visible:border-secondary focus-visible:outline-2 focus-visible:outline-secondary focus-visible:outline-offset-1",
        "disabled:cursor-not-allowed disabled:opacity-50",
        className,
      )}
      {...props}
    />
  );
}

export { Input, Textarea };
