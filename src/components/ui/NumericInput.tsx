"use client";

import { useState, type ChangeEvent, type InputHTMLAttributes } from "react";
import { cleanAmountTyping, cleanNumberTyping, sameTypedNumber, toLatinDigits } from "@/lib/digits";

type Props = InputHTMLAttributes<HTMLInputElement> & {
  /** A price or area box: points, commas and letters stay exactly as typed
   * (never joined), and the form says when what was typed is unclear. */
  amount?: boolean;
};

/**
 * A box people type numbers into (amounts, sizes, phone numbers, codes).
 * Arabic-Indic (١٢٣) and Persian (۱۲۳) digits are turned into 1 2 3 as they
 * are typed or pasted, so the box shows — and the form sends — Latin digits.
 *
 * A browser's own number box (type="number") silently throws Arabic digits
 * away, so `type="number"` is drawn as a text box with the number keyboard
 * (inputMode "decimal") that keeps only digits, a point and a minus sign —
 * the same characters a number box accepts. `min` and a whole-number `step`
 * decide what can be typed at all: no minus sign in a box with min 0, no
 * decimal point in a whole-number box (letters never). They also become a
 * `pattern`, so a pasted-in value the form can't take is still refused. Every other box (tel, inputMode numeric/decimal) only has its digits
 * converted; everything else typed is left for the form's own checks.
 */
export function NumericInput({ type, min, max, step, inputMode, pattern, onChange, value, amount, ...props }: Props) {
  const isNumberBox = type === "number";
  // A calculator keeps a number, not text, so "5." or an emptied box would
  // snap straight back to "5" / "0". Like the browser's number box, keep
  // what was typed while it still means the same number as `value`.
  const [draft, setDraft] = useState<string | null>(null);
  const shown =
    isNumberBox && value !== undefined && draft !== null && sameTypedNumber(draft, value)
      ? draft
      : value;

  const allowNegative = min == null || Number(min) < 0;
  // Money keeps baisa (3 decimals), so a point is allowed unless the box says
  // whole numbers only with a whole-number step (bedrooms, years built).
  const allowFraction = step == null || step === "any" || !Number.isInteger(Number(step));

  function handleChange(e: ChangeEvent<HTMLInputElement>) {
    const typed = e.target.value;
    const clean = isNumberBox && amount
      ? cleanAmountTyping(typed)
      : isNumberBox
      ? cleanNumberTyping(typed, { negative: allowNegative, fraction: allowFraction })
      : toLatinDigits(typed);
    if (clean !== typed) e.target.value = clean;
    setDraft(clean);
    onChange?.(e);
  }

  if (!isNumberBox) {
    return (
      <input
        type={type}
        min={min}
        max={max}
        step={step}
        inputMode={inputMode}
        pattern={pattern}
        value={value}
        onChange={handleChange}
        {...props}
      />
    );
  }

  const numberPattern =
    pattern ??
    (amount ? "[0-9.,]*" : `${allowNegative ? "-?" : ""}[0-9]*${allowFraction ? "(\\.[0-9]*)?" : ""}`);

  return (
    <input
      type="text"
      inputMode={inputMode ?? (allowFraction ? "decimal" : "numeric")}
      pattern={numberPattern}
      value={shown}
      onChange={handleChange}
      {...props}
    />
  );
}
