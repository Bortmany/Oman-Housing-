// Arabic counting grammar. Run with: npm test
//
// Arabic changes the counted word with the number: 1 → "سنة واحدة",
// 2 → "سنتان", 3–10 → "سنوات", 11–99 → "سنة" (accusative: "شهرًا"),
// 100+ → "سنة" / "شهر". So every count in messages/ar.json goes through an
// ICU plural with all forms — never "{years} سنة" with the number pasted in.
// These check real wording, that every plural renders for every kind of
// number, and that no bare number sits right before a counted word again.
import { readFileSync } from "node:fs";
import path from "node:path";
import { createTranslator } from "next-intl";

let failures = 0;
function expectEqual(label: string, actual: unknown, expected: unknown) {
  if (actual !== expected) {
    console.error(`FAIL ${label}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
    failures++;
  } else {
    console.log(`ok   ${label}`);
  }
}

const messages = JSON.parse(readFileSync(path.resolve(__dirname, "..", "..", "messages", "ar.json"), "utf8"));
const t = createTranslator({
  locale: "ar",
  messages,
  onError: (e) => {
    throw e;
  },
});

// The two the re-test caught, plus the other forms of the same sentences.
expectEqual("10 years", t("calculators.roi.totalReturn", { years: 10 }), "العائد الإجمالي المقدّر بعد 10 سنوات");
expectEqual("1 year", t("calculators.roi.totalReturn", { years: 1 }), "العائد الإجمالي المقدّر بعد سنة واحدة");
expectEqual("2 years", t("calculators.roi.totalReturn", { years: 2 }), "العائد الإجمالي المقدّر بعد سنتين");
expectEqual("25 years", t("calculators.roi.totalReturn", { years: 25 }), "العائد الإجمالي المقدّر بعد 25 سنة");
expectEqual("4000 months", t("calculators.roi.breakEvenMonths", { months: 4000, years: 333 }), "4000 شهر (~333 سنة)");
expectEqual("200 months", t("calculators.roi.breakEvenMonths", { months: 200, years: 17 }), "200 شهر (~17 سنة)");
expectEqual("5 months", t("calculators.roi.breakEvenMonths", { months: 5, years: 0 }), "5 أشهر (أقل من سنة)");
expectEqual("24 months", t("calculators.roi.breakEvenMonths", { months: 24, years: 2 }), "24 شهرًا (~سنتان)");
expectEqual("3 listings", t("properties.resultsCount", { count: 3 }), "3 إعلانات");
expectEqual("1 listing", t("properties.resultsCount", { count: 1 }), "إعلان واحد");
expectEqual("15 minutes", t("agencyData.rateLimited", { minutes: 15 }), "عدد كبير من عمليات الرفع. حاول مرة أخرى بعد 15 دقيقة.");
expectEqual("5 minutes", t("agencyData.rateLimited", { minutes: 5 }), "عدد كبير من عمليات الرفع. حاول مرة أخرى بعد 5 دقائق.");

type Leaf = [string, unknown];
function leaves(obj: unknown, prefix = ""): Leaf[] {
  if (obj !== null && typeof obj === "object") {
    return Object.entries(obj as Record<string, unknown>).flatMap(([k, v]) => leaves(v, prefix ? `${prefix}.${k}` : k));
  }
  return [[prefix, obj]];
}

// Every Arabic plural renders for zero, one, two, few, many and other.
let rendered = 0;
for (const [key, value] of leaves(messages)) {
  if (typeof value !== "string" || !value.includes(", plural,")) continue;
  const args = [...new Set([...value.matchAll(/\{(\w+)[,}]/g)].map((m) => m[1]))];
  for (const n of [0, 1, 2, 3, 11, 100]) {
    try {
      t(key, Object.fromEntries(args.map((a) => [a, n])));
      rendered++;
    } catch (e) {
      console.error(`FAIL ${key} with ${n}: ${(e as Error).message}`);
      failures++;
    }
  }
}
expectEqual("every Arabic plural renders for every number form", failures === 0 && rendered > 0, true);

// No bare number placeholder directly in front of a counted word.
const COUNTED =
  /\{\w+\} ?(سنة|سنوات|شهر|شهرًا|أشهر|إعلان|إعلانًا|إعلانات|رقمًا|أرقام|دقيقة|دقائق|ثانية|ثوان|صورة|صور|صفًا|صف|حرفًا|أحرف|مستخدم|عقارات|عقارًا|مشكلة|متوسطًا|يوم|يومًا|أيام|خانة)(?![\p{L}])/u;
/** The message with every `{x, plural, ...}` block taken out (brace-matched). */
function withoutPlurals(text: string): string {
  let out = "";
  let i = 0;
  while (i < text.length) {
    const m = /^\{\w+, plural,/.exec(text.slice(i));
    if (!m) {
      out += text[i++];
      continue;
    }
    let depth = 0;
    do {
      if (text[i] === "{") depth++;
      else if (text[i] === "}") depth--;
      i++;
    } while (depth > 0 && i < text.length);
  }
  return out;
}
expectEqual("the check spots a bare count", COUNTED.test(withoutPlurals("بعد {years} سنة")), true);
expectEqual("the check ignores counts inside a plural", COUNTED.test(withoutPlurals("{n, plural, few {{n} أشهر} other {{n} شهر}}")), false);
const bare = leaves(messages).filter(([, v]) => typeof v === "string" && COUNTED.test(withoutPlurals(v)));
expectEqual("no bare number before a counted word", JSON.stringify(bare.map(([k]) => k)), "[]");

if (failures > 0) {
  console.error(`\n${failures} Arabic plural test(s) failed`);
  process.exit(1);
}
console.log("\nAll Arabic plural tests passed.");
