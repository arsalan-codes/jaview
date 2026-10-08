"use client";

import * as React from "react";

import { Input } from "@/components/ui/input";
import { toEnglishDigits, toPersianDigits } from "@/lib/format";
import { cn } from "@/lib/utils";

/**
 * Numeric input that *displays* Persian digits while still accepting
 * either digit script from the keyboard (spec: Persian-digit numeric
 * input).
 *
 * The committed value is always an English-script number, so callers
 * never have to parse what is on screen. Typing an intermediate value
 * such as "۱۲." does not clobber the field — the effect only rewrites
 * the text when the incoming value differs from the last one this
 * component emitted, which means an external reset (the «بازنشانی»
 * button) is adopted while ordinary typing is left alone.
 */

type Props = {
  value: number;
  onCommit: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  disabled?: boolean;
  id?: string;
  className?: string;
  placeholder?: string;
  "aria-label"?: string;
};

function display(value: number): string {
  if (!Number.isFinite(value)) return "";
  // Avoid 0.30000000000000004 in the field while still allowing
  // decimals the user typed.
  const rounded = Math.round(value * 1e6) / 1e6;
  return toPersianDigits(String(rounded));
}

export function PersianNumberInput({
  value,
  onCommit,
  min,
  max,
  step,
  disabled,
  id,
  className,
  placeholder,
  "aria-label": ariaLabel,
}: Props) {
  const [text, setText] = React.useState(() => display(value));
  const lastEmitted = React.useRef(value);

  React.useEffect(() => {
    if (value !== lastEmitted.current) {
      lastEmitted.current = value;
      setText(display(value));
    }
  }, [value]);

  function handleChange(event: React.ChangeEvent<HTMLInputElement>) {
    // Keep only digits, sign and decimal point, in either script.
    const raw = event.target.value.replace(/[^0-9۰-۹.,-]/g, "");
    setText(raw);

    const parsed = Number(toEnglishDigits(raw).replace(/,/g, ""));
    if (!Number.isFinite(parsed)) return;

    let next = parsed;
    if (min !== undefined && next < min) next = min;
    if (max !== undefined && next > max) next = max;
    lastEmitted.current = next;
    onCommit(next);
  }

  return (
    <Input
      id={id}
      dir="ltr"
      inputMode="decimal"
      type="text"
      value={text}
      onChange={handleChange}
      min={min}
      max={max}
      step={step}
      disabled={disabled}
      placeholder={placeholder}
      aria-label={ariaLabel}
      className={cn("text-center tabular-nums", className)}
    />
  );
}
