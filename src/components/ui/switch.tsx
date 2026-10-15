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
        "bg-outline-variant hover:bg-outline",
        "focus-visible:outline-2 focus-visible:outline-secondary focus-visible:outline-offset-2",
        "data-[state=checked]:bg-secondary data-[state=checked]:hover:bg-secondary/90",
        "disabled:cursor-not-allowed disabled:opacity-50",
        className,
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb
        className={cn(
          "pointer-events-none block size-4 rounded-full bg-surface shadow-sm transition-transform",
          "data-[state=unchecked]:ring-1 data-[state=unchecked]:ring-outline",
          "data-[state=checked]:translate-x-4 data-[state=unchecked]:translate-x-0",
          "rtl:data-[state=checked]:-translate-x-4 rtl:data-[state=unchecked]:translate-x-0",
        )}
      />
    </SwitchPrimitive.Root>
  );
}

export { Switch };
