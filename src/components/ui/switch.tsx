"use client";

import * as React from "react";
import * as SwitchPrimitive from "radix-ui/switch";

import { cn } from "@/lib/utils";

function Switch({
  className,
  ...props
}: React.ComponentProps<typeof SwitchPrimitive.Root>) {
  return (
    <SwitchPrimitive.Root
      className={cn(
        "peer inline-flex h-5 w-9 shrink-0 items-center rounded-full border border-transparent transition-colors",
        "bg-primary-200 hover:bg-primary-300",
        "focus-visible:outline-2 focus-visible:outline-accent-600 focus-visible:outline-offset-2",
        "data-[state=checked]:bg-accent-600 data-[state=checked]:hover:bg-accent-700",
        "disabled:cursor-not-allowed disabled:opacity-50",
        className,
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb
        className={cn(
          "pointer-events-none block size-4 rounded-full bg-surface shadow-sm transition-transform",
          "data-[state=checked]:translate-x-4 data-[state=unchecked]:translate-x-0",
          "rtl:data-[state=checked]:-translate-x-4 rtl:data-[state=unchecked]:translate-x-0",
        )}
      />
    </SwitchPrimitive.Root>
  );
}

export { Switch };
