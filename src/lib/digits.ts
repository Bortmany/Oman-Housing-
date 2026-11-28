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
 * converted), one kind of decimal point and a minus sign. Thousands commas,
 * spaces and letters are dropped, the way a browser's number box ignores them.
 */
export function cleanNumberTyping(raw: string): string {
  return toLatinDigits(raw).replace(/[^0-9.\-]/g, "");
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
