// "Keep my place when I switch language" rules. Run with: npm test
import {
  buildCarry,
  isCarriedField,
  LOCALE_CARRY_MAX_AGE_MS,
  pathWithoutLocale,
  readCarry,
  scrollTarget,
} from "./localeCarry";

let failures = 0;
function expectEqual<T>(label: string, actual: T, expected: T) {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    console.error(`FAIL ${label}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
    failures++;
  } else {
    console.log(`ok   ${label}`);
  }
}

const LOCALES = ["en", "ar"];
expectEqual("path.strip", pathWithoutLocale("/ar/calculators/mortgage", LOCALES), "/calculators/mortgage");
expectEqual("path.root", pathWithoutLocale("/en", LOCALES), "/");
expectEqual("path.bare", pathWithoutLocale("/favorites", LOCALES), "/favorites");

// Typed text is carried; secrets never are.
expectEqual("field.number", isCarriedField({ tag: "INPUT", type: "number", name: "price" }), true);
expectEqual("field.textarea", isCarriedField({ tag: "TEXTAREA", type: "", name: "message" }), true);
expectEqual("field.select", isCarriedField({ tag: "SELECT", type: "", name: "phoneCode" }), true);
expectEqual("field.password", isCarriedField({ tag: "INPUT", type: "password", name: "password" }), false);
expectEqual("field.passwordAsText", isCarriedField({ tag: "INPUT", type: "text", name: "newPassword" }), false);
expectEqual("field.smsCode", isCarriedField({ tag: "INPUT", type: "text", name: "code" }), false);
expectEqual("field.file", isCarriedField({ tag: "INPUT", type: "file", name: "photo" }), false);
expectEqual("field.hidden", isCarriedField({ tag: "INPUT", type: "hidden", name: "listingId" }), false);
expectEqual("field.checkbox", isCarriedField({ tag: "INPUT", type: "checkbox", name: "tick" }), false);

// The tester's case: 150000 typed on the mortgage page survives the switch.
const now = 1_000_000;
const note = buildCarry({
  path: "/calculators/mortgage",
  scrollY: 600,
  scrollRatio: 0.5,
  fields: [["#price", "150000"], ["#rate", "4.5"]],
  pressed: ["mode-islamic"],
  savedAt: now,
});
const raw = JSON.stringify(note);
expectEqual("read.samePage", readCarry(raw, "/calculators/mortgage", now + 500)?.fields["#price"], "150000");
expectEqual("read.pressed", readCarry(raw, "/calculators/mortgage", now + 500)?.pressed, ["mode-islamic"]);
expectEqual("read.otherPageIgnored", readCarry(raw, "/calculators/roi", now + 500), null);
expectEqual("read.staleIgnored", readCarry(raw, "/calculators/mortgage", now + LOCALE_CARRY_MAX_AGE_MS + 1), null);
expectEqual("read.junkIgnored", readCarry("{not json", "/calculators/mortgage", now), null);
expectEqual("read.empty", readCarry(null, "/", now), null);

// Same share of the way down, even if the other language's page is taller.
expectEqual("scroll.sameShare", scrollTarget(note, 1400), 700);
expectEqual("scroll.cannotScroll", scrollTarget(note, 0), 0);
// Oversized text is trimmed, odd ratios clamped.
const big = buildCarry({ path: "/", scrollY: -5, scrollRatio: 7, fields: [["#m", "x".repeat(9000)]], pressed: [], savedAt: now });
expectEqual("build.trimmed", big.fields["#m"].length, 5000);
expectEqual("build.ratioClamped", big.scrollRatio, 1);
expectEqual("build.scrollNotNegative", big.scrollY, 0);

if (failures > 0) {
  console.error(`\n${failures} locale-carry test(s) failed`);
  process.exit(1);
}
console.log("\nAll locale-carry tests passed.");
