// ---------------------------------------------------------------------------
// Digits people type on an Arabic or Persian keyboard, turned into the Latin
// digits the app works with. Used by every number box (NumericInput in
// src/components/ui/) as the visitor types, and by the server when it reads a
// typed number, so "١٢٠٠٠٠" and "۱۲۰۰۰۰" both mean 120000. Pure functions,
// tested in digits.test.ts.
// ---------------------------------------------------------------------------

/** Arabic-Indic (٠–٩) and Persian (۰–۹) digits to 0–9; the Arabic decimal mark (٫) to "."; the Arabic thousands mark (٬) dropped. Everything else is kept. */
export function toLatinDigits(raw: string): string {
  let out = "";
  for (const ch of raw) {
    const code = ch.codePointAt(0) ?? 0;
    if (code >= 0x0660 && code <= 0x0669) out += String(code - 0x0660);
    else if (code >= 0x06f0 && code <= 0x06f9) out += String(code - 0x06f0);
    else if (code === 0x066b) out += ".";
    else if (code === 0x066c) continue;
    else out += ch;
  }
  return out;
}

/**
 * What a plain number box keeps while someone types: digits (any script,
 * converted), one decimal point and a leading minus sign. Thousands commas,
 * spaces and letters are dropped, the way a browser's number box ignores them.
 * A box that takes no negatives (min 0) drops the minus too. A whole-number
 * box (step 1) keeps a typed point or comma as it is — never joining the
 * digits either side — so the form can show "Whole numbers only".
 */
export function cleanNumberTyping(
  raw: string,
  allow: { negative?: boolean; fraction?: boolean } = {}
): string {
  const negative = allow.negative ?? true;
  const fraction = allow.fraction ?? true;
  // A whole-number box keeps a typed decimal point or comma, so "2.5" stays
  // "2.5" and the form can say "Whole numbers only" — dropping it would
  // silently turn 2.5 into 25.
  if (!fraction) return toLatinDigits(raw).replace(/[^0-9.,]/g, "");
  const kept = toLatinDigits(raw).replace(/[^0-9.\-]/g, "");
  // A minus only at the very start, and only where a box takes negatives.
  const sign = negative && kept.startsWith("-") ? "-" : "";
  let body = kept.replace(/-/g, "");
  // One decimal point at most: the first one stays.
  const point = body.indexOf(".");
  if (point !== -1) body = body.slice(0, point + 1) + body.slice(point + 1).replace(/\./g, "");
  return sign + body;
}

/** A decimal point or comma (any script) in text meant to be a whole number. */
export function hasFractionMark(text: string): boolean {
  return /[.,٫٬]/.test(text);
}

/**
 * A typed number read on the server, any digit script: thousands commas and
 * spaces are ignored, anything else that is not a number stays invalid (NaN).
 * An empty box is NaN too — callers decide whether empty is allowed.
 */
export function numberFromText(raw: unknown): number {
  const s = toLatinDigits(String(raw ?? "")).replace(/[,\s]/g, "");
  return s === "" ? NaN : Number(s);
}

/**
 * Does the text in a number box still stand for this number? ("5." and 5,
 * "" and 0 — what a number box shows while someone is mid-way through typing.)
 */
export function sameTypedNumber(text: string, value: unknown): boolean {
  const a = Number(text);
  const b = Number(value);
  return a === b || (Number.isNaN(a) && Number.isNaN(b));
}

/**
 * What a price or area box in the listing form keeps while someone types:
 * digits (any script, converted), points, commas and letters exactly where
 * they were typed — only spaces and the minus sign go. Nothing is joined, so
 * "120,5", "1.2.3" or "1e5" stay on screen as typed and readAmount() decides
 * what they mean (or says why it can't).
 */
export function cleanAmountTyping(raw: string): string {
  // Arabic thousands mark (٬) becomes a comma here rather than vanishing.
  return toLatinDigits(raw.replace(/٬/g, ",")).replace(/[\s\-]/g, "");
}

/**
 * A typed price or area, read the same way in the browser and on the server.
 * One decimal separator: "." or the Arabic "٫", or a single "," followed by
 * 1–2 digits at the very end ("120,5" is 120.5). Commas in groups of three
 * are thousands ("100,000" and "1,250.5"). Anything else — two points, mixed
 * or uneven commas, letters such as the "e" in "1e5" — is "unclear" and is
 * refused, never guessed. Empty is null.
 */
export function readAmount(raw: unknown): number | null | "unclear" {
  const s = toLatinDigits(String(raw ?? "").replace(/٬/g, ",")).replace(/\s/g, "");
  if (s === "") return null;
  // A leading minus is read (so the caller can say "must be more than zero").
  const sign = s.startsWith("-") ? "-" : "";
  const body = sign ? s.slice(1) : s;
  let plain: string | null = null;
  if (/^\d+(\.\d+)?$/.test(body)) plain = body;
  else if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(body)) plain = body.replace(/,/g, "");
  else if (/^\d+,\d{1,2}$/.test(body)) plain = body.replace(",", ".");
  if (plain === null) return "unclear";
  const n = Number(sign + plain);
  return Number.isFinite(n) ? n : "unclear";
}

/**
 * The same check while someone is still typing: a separator just typed at the
 * end ("120," or "120.") is not flagged yet — the next digit decides.
 */
export function amountLooksUnclear(text: string): boolean {
  const s = String(text ?? "").trim();
  if (s === "") return false;
  const pending = /[.,٫٬]$/.test(s) ? s.slice(0, -1) : s;
  if (pending === "") return true;
  return readAmount(pending) === "unclear";
}
