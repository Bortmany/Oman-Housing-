// Tests for Arabic/Persian digits in number boxes. Run with: npm test
import { amountLooksUnclear, cleanAmountTyping, cleanNumberTyping, hasFractionMark, readAmount, numberFromText, sameTypedNumber, toLatinDigits } from "./digits";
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
// listing form's bedrooms, bathrooms and year built. Letters and the minus go;
// a typed point or comma STAYS, so the form can say "Whole numbers only" —
// the digits either side are never joined (2.5 must never become 25).
const whole = { negative: false, fraction: false };
const amount = { negative: false, fraction: true };
expectEqual("typing.letters inside", cleanNumberTyping("12abc3", whole), "123");
expectEqual("typing.no minus in a min-0 box", cleanNumberTyping("-2", whole), "2");
expectEqual("typing.bathrooms 2.5 kept, not 25", cleanNumberTyping("2.5", whole), "2.5");
expectEqual("typing.year 2020.5 kept, not 20205", cleanNumberTyping("2020.5", whole), "2020.5");
expectEqual("typing.arabic decimal kept as a point", cleanNumberTyping("٢٫٥", whole), "2.5");
expectEqual("typing.comma kept in a year", cleanNumberTyping("2,000", whole), "2,000");
expectEqual("typing.arabic year", cleanNumberTyping("٢٠٢٠", whole), "2020");
expectEqual("fraction mark.point", hasFractionMark("2.5"), true);
expectEqual("fraction mark.arabic", hasFractionMark("٢٫٥"), true);
expectEqual("fraction mark.comma", hasFractionMark("2,000"), true);
expectEqual("fraction mark.whole", hasFractionMark("2020"), false);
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

// Price and area in the listing form: one decimal separator, thousands in
// threes, anything else "unclear" — digits are never joined silently.
expectEqual("amount.120,5 is 120.5", readAmount("120,5"), 120.5);
expectEqual("amount.120.5", readAmount("120.5"), 120.5);
expectEqual("amount.arabic ١٢٠٫٥", readAmount("١٢٠٫٥"), 120.5);
expectEqual("amount.100,000 thousands", readAmount("100,000"), 100000);
expectEqual("amount.arabic thousands ١٠٠٬٠٠٠", readAmount("١٠٠٬٠٠٠"), 100000);
expectEqual("amount.1,250.5", readAmount("1,250.5"), 1250.5);
expectEqual("amount.120,50", readAmount("120,50"), 120.5);
expectEqual("amount.1.2.3 unclear, not 1.23", readAmount("1.2.3"), "unclear");
expectEqual("amount.1e5 unclear, not 15 or 100000", readAmount("1e5"), "unclear");
expectEqual("amount.1,2,3 unclear", readAmount("1,2,3"), "unclear");
expectEqual("amount.12,3456 unclear", readAmount("12,3456"), "unclear");
expectEqual("amount.1,000,0 unclear", readAmount("1,000,0"), "unclear");
expectEqual("amount.empty", readAmount(""), null);
expectEqual("amount.negative read", readAmount("-5"), -5);
expectEqual("amount typing.120,5 kept", cleanAmountTyping("120,5"), "120,5");
expectEqual("amount typing.1.2.3 kept", cleanAmountTyping("1.2.3"), "1.2.3");
expectEqual("amount typing.1e5 kept", cleanAmountTyping("1e5"), "1e5");
expectEqual("amount typing.arabic ١٢٠٫٥", cleanAmountTyping("١٢٠٫٥"), "120.5");
expectEqual("amount typing.arabic thousands kept as comma", cleanAmountTyping("٧٥٬٠٠٠"), "75,000");
expectEqual("amount live.120, not flagged yet", amountLooksUnclear("120,"), false);
expectEqual("amount live.1.2.3 flagged", amountLooksUnclear("1.2.3"), true);
expectEqual("amount live.1e5 flagged", amountLooksUnclear("1e5"), true);
expectEqual("amount live.100,000 fine", amountLooksUnclear("100,000"), false);

if (failures > 0) {
  console.error(`\n${failures} digits test(s) failed`);
  process.exit(1);
}
console.log("\nall digits tests passed");
