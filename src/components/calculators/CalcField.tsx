"use client";

import { useTranslations } from "next-intl";
import { Input, Label, Hint, FieldError } from "@/components/ui/Field";
import type { CalcFieldProblem, FieldLimit } from "@/lib/calculators/limits";

// One number box for every calculator: label, the browser hint min/max from
// the shared limits (src/lib/calculators/limits.ts), a red ring and a short
// note naming the allowed range when the value is outside it.

// Limits are written with Latin digits in both languages (same as money).
const fmt = (n: number) => n.toLocaleString("en-US");

export function CalcField({
  id,
  label,
  value,
  onChange,
  limit,
  problem,
  hint,
  step,
}: {
  id: string;
  label: string;
  value: number;
  onChange: (value: number) => void;
  limit: FieldLimit;
  problem?: CalcFieldProblem;
  hint?: string;
  step?: number;
}) {
  const t = useTranslations("calculators.limits");
  const errorId = `${id}-error`;
  const message =
    problem === "downOverPrice"
      ? t("downOverPrice")
      : problem === "range"
        ? t(limit.unit, { min: fmt(limit.min), max: fmt(limit.max) })
        : null;

  return (
    <div>
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        type="number"
        inputMode="decimal"
        min={limit.min}
        max={limit.max}
        step={step}
        value={Number.isFinite(value) ? value : ""}
        onChange={(e) => onChange(e.target.value === "" ? Number.NaN : Number(e.target.value))}
        error={!!message}
        aria-describedby={message ? errorId : undefined}
      />
      {hint && <Hint>{hint}</Hint>}
      {message && (
        <FieldError>
          <span id={errorId}>{message}</span>
        </FieldError>
      )}
    </div>
  );
}

/** Shown in place of the results while any box is invalid — never a guessed answer. */
export function FixFieldsNote() {
  const t = useTranslations("calculators.limits");
  return (
    <p
      role="status"
      className="mt-4 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900 ring-1 ring-amber-600/20 dark:bg-amber-950 dark:text-amber-100"
    >
      {t("fixFields")}
    </p>
  );
}
