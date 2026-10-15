"use client";

import * as React from "react";
import { Slot } from "radix-ui";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full text-sm font-semibold transition-[color,background-color,border-color,transform] duration-[var(--motion-duration-fast)] disabled:pointer-events-none disabled:opacity-50 active:scale-[0.98] [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0 focus-visible:outline-2 focus-visible:outline-secondary focus-visible:outline-offset-2",
  {
    variants: {
      variant: {
        default: "bg-accent-600 text-white shadow-md hover:bg-accent-700 hover:shadow-lg active:bg-accent-800",
        primary: "bg-primary-700 text-white hover:bg-primary-800 active:bg-primary-900",
        tonal: "bg-primary-container text-on-primary-container hover:bg-primary-container/85",
        secondary: "bg-secondary-container text-on-secondary-container hover:bg-secondary-container/85",
        outline: "border border-outline-variant bg-surface text-foreground hover:bg-surface-container-low",
        ghost: "text-foreground hover:bg-surface-container-low",
        destructive: "bg-danger text-white hover:bg-danger/90",
        link: "text-secondary underline-offset-4 hover:underline",
      },
      size: {
        default: "h-10 px-4",
        sm: "h-10 px-4 text-xs",
        lg: "h-12 px-6 text-base",
        xl: "h-14 px-8 text-base",
        icon: "size-11",
        iconSm: "size-10",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

function Button({
  className,
  variant,
  size,
  asChild = false,
  type,
  ...props
}: ButtonProps) {
  const Comp = asChild ? Slot.Slot : "button";
  return (
    <Comp
      // An untyped <button> defaults to type="submit", so any action
      // button inside a form would silently file the whole form — the
      // placement editor's «تأیید جای‌گذاری» submitted the listing at
      // step ۶ that way. Default to "button"; real submits say so
      // explicitly with type="submit".
      type={asChild ? undefined : (type ?? "button")}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}

export { Button, buttonVariants };
