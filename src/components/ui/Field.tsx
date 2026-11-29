import type {
  InputHTMLAttributes,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from "react";
import { NumericInput } from "./NumericInput";

// min-h-11 keeps every field at least 44px tall — a comfortable thumb target.
const inputBase =
  "block min-h-11 w-full rounded-lg border-0 bg-white px-3 py-2 text-sm text-stone-900 ring-1 ring-inset placeholder:text-stone-400 focus:ring-2 focus:ring-inset dark:bg-stone-900 dark:text-stone-100 dark:placeholder:text-stone-500";

// One ring color at a time: normal teal focus, or the red error state a form
// switches on for the specific field that failed.
const ringNormal =
  "ring-stone-300 focus:ring-teal-700 dark:ring-stone-700 dark:focus:ring-teal-400";
const ringError =
  "ring-rose-600 focus:ring-rose-600 dark:ring-rose-500 dark:focus:ring-rose-500";

function fieldClass(error: boolean | undefined, className: string) {
  return `${inputBase} ${error ? ringError : ringNormal} ${className}`;
}

export function Label({
  className = "",
  ...props
}: React.LabelHTMLAttributes<HTMLLabelElement>) {
  return (
    <label
      className={`mb-1 block text-sm font-medium text-stone-700 dark:text-stone-300 ${className}`}
      {...props}
    />
  );
}

export function Hint({ children }: { children: React.ReactNode }) {
  return <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">{children}</p>;
}

export function FieldError({ children }: { children?: React.ReactNode }) {
  if (!children) return null;
  return <p className="mt-1 text-xs text-rose-700 dark:text-rose-400">{children}</p>;
}

export function Input({
  className = "",
  error,
  amount,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { error?: boolean; amount?: boolean }) {
  // Number, phone and code boxes turn Arabic/Persian digits into 0–9 as they
  // are typed (a plain number box would silently drop them).
  const numeric =
    props.type === "number" ||
    props.type === "tel" ||
    props.inputMode === "numeric" ||
    props.inputMode === "decimal" ||
    props.inputMode === "tel";
  if (numeric) {
    return (
      <NumericInput
        className={fieldClass(error, className)}
        aria-invalid={error || undefined}
        amount={amount}
        {...props}
      />
    );
  }
  return (
    <input
      className={fieldClass(error, className)}
      aria-invalid={error || undefined}
      {...props}
    />
  );
}

export function Select({
  className = "",
  error,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement> & { error?: boolean }) {
  return (
    <select
      className={fieldClass(error, className)}
      aria-invalid={error || undefined}
      {...props}
    />
  );
}

export function Textarea({
  className = "",
  error,
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement> & { error?: boolean }) {
  return (
    <textarea
      className={fieldClass(error, className)}
      aria-invalid={error || undefined}
      rows={4}
      {...props}
    />
  );
}
