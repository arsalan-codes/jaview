"use client";

import * as React from "react";
import * as LabelPrimitive from "radix-ui/label";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const labelVariants = cva(
  "text-sm font-medium text-foreground peer-disabled:cursor-not-allowed peer-disabled:opacity-70",
  {
    variants: {
      variant: {
        default: "",
        subtle: "text-sm font-normal text-muted",
      },
    },
    defaultVariants: { variant: "default" },
  },
);

function Label({
  className,
  variant,
  ...props
}: React.ComponentProps<typeof LabelPrimitive.Root> &
  VariantProps<typeof labelVariants>) {
  return (
    <LabelPrimitive.Root
      className={cn(labelVariants({ variant }), className)}
      data-slot="label"
      {...props}
    />
  );
}

export { Label };
