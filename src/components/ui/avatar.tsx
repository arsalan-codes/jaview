"use client";

import * as React from "react";
import * as AvatarPrimitive from "radix-ui/avatar";

import { cn } from "@/lib/utils";

function Avatar({
  className,
  src,
  fallback,
}: React.ComponentProps<typeof AvatarPrimitive.Root> & {
  src?: string | null;
  fallback: string;
}) {
  return (
    <AvatarPrimitive.Root
      className={cn("relative flex size-10 shrink-0 overflow-hidden rounded-full", className)}
    >
      {src ? (
        <AvatarPrimitive.Image
          className="aspect-square size-full object-cover"
          src={src}
          alt={fallback}
          loading="lazy"
        />
      ) : null}
      <AvatarPrimitive.Fallback
        className={cn(
          "flex size-full items-center justify-center rounded-full bg-primary-container text-sm font-bold text-primary",
        )}
        delayMs={300}
      >
        {fallback}
      </AvatarPrimitive.Fallback>
    </AvatarPrimitive.Root>
  );
}

export { Avatar };
