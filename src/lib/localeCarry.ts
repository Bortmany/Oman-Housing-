// Keeping your place when you switch language.
//
// Switching English <-> Arabic loads the page again in the other language
// (the language is the top of every address). Search filters already ride
// along in the address; this covers the rest: how far down the page you were,
// and anything you had typed but not sent yet (calculator figures, a
// half-written enquiry). Just before the switch the page writes a small note
// into this browser tab's own storage (sessionStorage — never sent anywhere,
// gone when the tab closes); the page in the new language reads it once,
// puts things back, and deletes it.
//
// Pure helpers only (no browser objects), so the rules are unit-tested in
// localeCarry.test.ts. The browser half is src/components/layout/LocaleCarry.tsx.

export const LOCALE_CARRY_KEY = "opip:locale-carry";

/** A note older than this is ignored (the switch never takes this long). */
export const LOCALE_CARRY_MAX_AGE_MS = 20_000;

/** Longest text kept for one box — the longest box in the app is 5,000. */
const MAX_VALUE_LENGTH = 5_000;
/** Most boxes kept from one page. */
const MAX_FIELDS = 60;

export type LocaleCarry = {
  /** The page, without its language prefix ("/calculators/mortgage"). */
  path: string;
  /** How far down the page, as a share of the scrollable height (0-1). */
  scrollRatio: number;
  /** The same in pixels (kept for a page that cannot scroll yet). */
  scrollY: number;
  /** Box key -> what was typed. */
  fields: Record<string, string>;
  /** Ids of toggle buttons that were switched on (e.g. "Islamic financing"). */
  pressed: string[];
  savedAt: number;
};

/** "/ar/calculators/mortgage" -> "/calculators/mortgage" ("/en" -> "/"). */
export function pathWithoutLocale(pathname: string, locales: readonly string[]): string {
  const parts = pathname.split("/").filter(Boolean);
  const rest = parts.length > 0 && locales.includes(parts[0]) ? parts.slice(1) : parts;
  return `/${rest.join("/")}`;
}

/** Input types that hold text a person typed (never passwords or files). */
const CARRIED_INPUT_TYPES = new Set([
  "text", "number", "email", "tel", "search", "url", "date", "month", "range", "",
]);

/** Should a box of this kind and name be carried over? */
export function isCarriedField(field: { tag: string; type: string; name: string }): boolean {
  const tag = field.tag.toLowerCase();
  if (tag === "textarea" || tag === "select") return true;
  if (tag !== "input") return false;
  const type = field.type.toLowerCase();
  if (!CARRIED_INPUT_TYPES.has(type)) return false;
  // Anything password-like or a one-time code is never written down.
  return !/pass|otp|code$|token|captcha|cf-turnstile/i.test(field.name);
}

/** Build the note, trimming anything oversized. */
export function buildCarry(input: Omit<LocaleCarry, "fields"> & { fields: Array<[string, string]> }): LocaleCarry {
  const fields: Record<string, string> = {};
  for (const [key, value] of input.fields.slice(0, MAX_FIELDS)) {
    fields[key] = value.slice(0, MAX_VALUE_LENGTH);
  }
  return {
    path: input.path,
    scrollRatio: Math.min(Math.max(Number.isFinite(input.scrollRatio) ? input.scrollRatio : 0, 0), 1),
    scrollY: Math.max(0, Math.round(input.scrollY) || 0),
    fields,
    pressed: input.pressed.slice(0, 20),
    savedAt: input.savedAt,
  };
}

/**
 * Read a stored note back: only for the same page, only if fresh, and only if
 * it looks like a note this app wrote. Anything else = null (start fresh).
 */
export function readCarry(raw: string | null, currentPath: string, now: number): LocaleCarry | null {
  if (!raw) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== "object") return null;
  const c = parsed as Partial<LocaleCarry>;
  if (typeof c.path !== "string" || c.path !== currentPath) return null;
  if (typeof c.savedAt !== "number" || now - c.savedAt > LOCALE_CARRY_MAX_AGE_MS || now < c.savedAt) {
    return null;
  }
  const fields: Record<string, string> = {};
  if (c.fields && typeof c.fields === "object") {
    for (const [k, v] of Object.entries(c.fields)) if (typeof v === "string") fields[k] = v;
  }
  return buildCarry({
    path: c.path,
    scrollRatio: typeof c.scrollRatio === "number" ? c.scrollRatio : 0,
    scrollY: typeof c.scrollY === "number" ? c.scrollY : 0,
    fields: Object.entries(fields),
    pressed: Array.isArray(c.pressed) ? c.pressed.filter((x): x is string => typeof x === "string") : [],
    savedAt: c.savedAt,
  });
}

/**
 * Where to scroll on the new page: the same share of the way down — the other
 * language's text can make the page a little taller or shorter, so a share
 * lands on the same section where a pixel count would drift.
 */
export function scrollTarget(carry: LocaleCarry, newMax: number): number {
  if (!(newMax > 0)) return 0;
  return Math.round(carry.scrollRatio * newMax);
}
