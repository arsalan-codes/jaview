"use client";

import * as React from "react";
import * as DialogPrimitive from "radix-ui/dialog";
import { X } from "lucide-react";

import { cn } from "@/lib/utils";

function Dialog({
  trigger,
  children,
  className,
  title,
  titleClassName,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Root> & {
  trigger?: React.ReactNode;
  title?: string;
  titleClassName?: string;
  className?: string;
}) {
  return (
    <DialogPrimitive.Root {...props}>
      {trigger ? (
        <DialogPrimitive.Trigger asChild>{trigger}</DialogPrimitive.Trigger>
      ) : null}
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/50 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=open]:fade-in-0 data-[state=closed]:fade-out-0" />
        <DialogPrimitive.Content
          className={cn(
            "fixed left-1/2 top-1/2 z-50 w-full max-w-lg translate-x-[-50%] translate-y-[-50%] rounded-lg border border-border-soft bg-surface p-6 shadow-pop focus-visible:outline-none data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=open]:zoom-in-95 data-[state=closed]:zoom-out-95",
            "data-[state=closed]:slide-out-to-left-1/2 data-[state=closed]:slide-out-to-top-[48%]",
            className,
          )}
        >
          {title ? (
            <DialogPrimitive.Title
              className={cn("mb-3 text-lg font-bold text-foreground", titleClassName)}
            >
              {title}
            </DialogPrimitive.Title>
          ) : (
            <DialogPrimitive.Title className="sr-only">دیالوگ</DialogPrimitive.Title>
          )}
          {children}
          <DialogPrimitive.Close
            className="absolute end-4 top-4 flex size-11 items-center justify-center rounded-full text-muted transition-colors hover:bg-surface-container-high hover:text-foreground"
            aria-label="بستن"
          >
            <X className="size-5" aria-hidden="true" />
          </DialogPrimitive.Close>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

export { Dialog };
