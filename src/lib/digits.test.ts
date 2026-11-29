// Tests for Arabic/Persian digits in number boxes. Run with: npm test
import { cleanNumberTyping, numberFromText, sameTypedNumber, toLatinDigits } from "./digits";
import { parseSearchFilters } from "./searchFilters";
import { parseDays, parsePriceAmount } from "./payments/priceCore";

let failures = 0;
function expectEqual<T>(label: string, actual: T, expected: T) {
  if (!Object.is(actual, expected)) {
    console.error(`FAIL ${label}: expected ${expected}, got ${actual}`);
    failures++;
  } else {
    console.log(`ok   ${label} = ${actual}`);
  }
}

// Every digit script people type in Oman becomes 0–9.
expectEqual("arabic-indic", toLatinDigits("١٠٠٠٠٠"), "100000");
expectEqual("persian", toLatinDigits("۱۲۳۴۵۶۷۸۹۰"), "1234567890");
expectEqual("arabic decimal mark", toLatinDigits("٤٥٠٫٥٠٠"), "450.500");
expectEqual("arabic thousands mark dropped", toLatinDigits("١٢٠٬٠٠٠"), "120000");
expectEqual("latin untouched", toLatinDigits("+968 9123 4567"), "+968 9123 4567");
expectEqual("mixed scripts", toLatinDigits("1٢۳"), "123");

// What a number box keeps while typing: digits, point, minus — nothing else.
expectEqual("typing.arabic", cleanNumberTyping("١٢٠٠٠٠"), "120000");
expectEqual("typing.baisa kept", cleanNumberTyping("٤٥٠.٥٠٠"), "450.500");
expectEqual("typing.commas dropped", cleanNumberTyping("120,000"), "120000");
expectEqual("typing.letters dropped", cleanNumberTyping("12abc"), "12");
expectEqual("typing.negative kept", cleanNumberTyping("-23.5"), "-23.5");
expectEqual("typing.empty", cleanNumberTyping(""), "");

// Boxes that take no negatives (min 0) or only whole numbers (step 1) — the
// listing form's bedrooms, bathrooms and year built — refuse the minus and the
// point as they are typed; price and area keep their decimals.
const whole = { negative: false, fraction: false };
const amount = { negative: false, fraction: true };
expectEqual("typing.letters inside", cleanNumberTyping("12abc3", whole), "123");
expectEqual("typing.no minus in a min-0 box", cleanNumberTyping("-2", whole), "2");
expectEqual("typing.year has no point", cleanNumberTyping("2020.5", whole), "20205");
expectEqual("typing.arabic year", cleanNumberTyping("٢٠٢٠", whole), "2020");
expectEqual("typing.price keeps baisa", cleanNumberTyping("١٢٠٠٠٠٫٥٠٠", amount), "120000.500");
expectEqual("typing.price no minus", cleanNumberTyping("-5000", amount), "5000");
expectEqual("typing.one point only", cleanNumberTyping("1.2.3", amount), "1.23");
expectEqual("typing.minus only at the start", cleanNumberTyping("5-3"), "53");
expectEqual("typing.calculator minus still allowed", cleanNumberTyping("-3.5"), "-3.5");

// Mid-typing text that still means the calculator's number stays on screen.
expectEqual("draft.trailing point", sameTypedNumber("5.", 5), true);
expectEqual("draft.empty is zero", sameTypedNumber("", 0), true);
expectEqual("draft.minus alone", sameTypedNumber("-", NaN), true);
expectEqual("draft.changed elsewhere", sameTypedNumber("5", 6), false);

// The server reads typed numbers the same way, and still refuses nonsense.
expectEqual("server.arabic", numberFromText("١٨٥٠٠٠"), 185000);
expectEqual("server.persian decimal", numberFromText("۱۲۳٫۵"), 123.5);
expectEqual("server.commas", numberFromText("185,000"), 185000);
expectEqual("server.letters refused", Number.isNaN(numberFromText("12abc")), true);
expectEqual("server.empty", Number.isNaN(numberFromText("")), true);

// Search filters typed with Arabic digits filter, not vanish.
const arFilters = parseSearchFilters({ minPrice: "١٠٠٠٠٠", maxPrice: "۲۵۰۰۰۰", beds: "٣" });
expectEqual("search.minPrice", arFilters.minPrice, 100000);
expectEqual("search.maxPrice", arFilters.maxPrice, 250000);
expectEqual("search.beds", arFilters.minBedrooms, 3);
expectEqual("search.negative still ignored", parseSearchFilters({ minPrice: "-٥" }).minPrice, undefined);

// Admin prices: Persian digits now work as well as Arabic-Indic; baisa kept.
expectEqual("price.persian", parsePriceAmount("۳٫۵۰۰"), "3.500");
expectEqual("price.arabic", parsePriceAmount("٣.٥٠٠"), "3.500");
expectEqual("days.arabic", parseDays("٣٠"), 30);
expectEqual("days.persian", parseDays("۳۰"), 30);

if (failures > 0) {
  console.error(`\n${failures} digits test(s) failed`);
  process.exit(1);
}
console.log("\nall digits tests passed");
