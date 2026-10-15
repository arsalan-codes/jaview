"use client";

import * as React from "react";
import * as SheetPrimitive from "radix-ui/dialog";
import { X } from "lucide-react";

import { cn } from "@/lib/utils";

/**
 * Drawer / Sheet used for mobile navigation and filter drawers.
 */
function Sheet({
  trigger,
  title,
  side = "right",
  className,
  children,
  ...props
}: React.ComponentProps<typeof SheetPrimitive.Root> & {
  trigger?: React.ReactNode;
  title?: string;
  side?: "top" | "bottom" | "left" | "right";
  className?: string;
}) {
  return (
    <SheetPrimitive.Root {...props}>
      {trigger ? (
        <SheetPrimitive.Trigger asChild>{trigger}</SheetPrimitive.Trigger>
      ) : null}
      <SheetPrimitive.Portal>
        <SheetPrimitive.Overlay className="fixed inset-0 z-50 bg-black/50 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=open]:fade-in-0 data-[state=closed]:fade-out-0" />
        <SheetPrimitive.Content
          className={cn(
            "fixed z-50 flex flex-col gap-4 bg-surface p-6 shadow-pop transition ease-in-out data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=open]:duration-300",
            side === "right" &&
              "inset-y-0 right-0 h-full w-4/5 max-w-sm data-[state=open]:slide-in-from-right-full data-[state=closed]:slide-out-to-right-full",
            side === "left" &&
              "inset-y-0 left-0 h-full w-4/5 max-w-sm data-[state=open]:slide-in-from-left-full data-[state=closed]:slide-out-to-left-full",
            side === "top" &&
              "inset-x-0 top-0 border-b border-border-soft data-[state=open]:slide-in-from-top-full data-[state=closed]:slide-out-to-top-full",
            side === "bottom" &&
              "inset-x-0 bottom-0 border-t border-border-soft data-[state=open]:slide-in-from-bottom-full data-[state=closed]:slide-out-to-bottom-full",
            className,
          )}
        >
          {title ? (
            <SheetPrimitive.Title className="text-lg font-bold text-foreground">
              {title}
            </SheetPrimitive.Title>
          ) : (
            <SheetPrimitive.Title className="sr-only">منو</SheetPrimitive.Title>
          )}
          {children}
          <SheetPrimitive.Close
            className="absolute end-4 top-4 flex size-11 items-center justify-center rounded-full text-muted transition-colors hover:bg-surface-container-high hover:text-foreground"
            aria-label="بستن"
          >
            <X className="size-5" aria-hidden="true" />
          </SheetPrimitive.Close>
        </SheetPrimitive.Content>
      </SheetPrimitive.Portal>
    </SheetPrimitive.Root>
  );
}

export { Sheet };
