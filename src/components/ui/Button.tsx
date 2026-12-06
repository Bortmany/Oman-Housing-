import { type ButtonHTMLAttributes, type AnchorHTMLAttributes } from "react";
import { Link } from "@/i18n/navigation";

const variants = {
  primary:
    "bg-teal-800 text-white hover:bg-teal-700 focus-visible:outline-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500",
  secondary:
    "bg-white text-stone-900 ring-1 ring-stone-300 hover:bg-stone-100 focus-visible:outline-stone-400 dark:bg-stone-900 dark:text-stone-100 dark:ring-stone-700 dark:hover:bg-stone-800",
  danger:
    "bg-rose-700 text-white hover:bg-rose-600 focus-visible:outline-rose-700 dark:bg-rose-600 dark:hover:bg-rose-500",
  ghost:
    "text-teal-800 hover:bg-teal-50 focus-visible:outline-teal-800 dark:text-teal-300 dark:hover:bg-teal-950",
} as const;

// min-h-11 keeps every button at least 44px tall — a comfortable thumb target.
const base =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-50 disabled:pointer-events-none";

type Variant = keyof typeof variants;

export function Button({
  variant = "primary",
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button
      className={`${base} ${variants[variant]} ${className}`}
      {...props}
    />
  );
}

export function ButtonLink({
  variant = "primary",
  className = "",
  href,
  ...props
}: Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> & {
  variant?: Variant;
  href: string;
}) {
  return (
    <Link
      href={href}
      className={`${base} ${variants[variant]} ${className}`}
      {...props}
    />
  );
}

/**
 * A button-styled link to a real file in public/ (a CSV template, a PDF).
 * A plain <a>, NOT the locale-aware Link: that one adds /en or /ar in front,
 * and files never live under a language (/en/templates/x.csv is a 404).
 */
export function ButtonFileLink({
  variant = "primary",
  className = "",
  href,
  ...props
}: AnchorHTMLAttributes<HTMLAnchorElement> & {
  variant?: Variant;
  href: string;
}) {
  return (
    <a
      href={href}
      className={`${base} ${variants[variant]} ${className}`}
      {...props}
    />
  );
}
