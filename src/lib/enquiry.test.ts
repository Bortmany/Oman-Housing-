// Enquiry-guard and contact-field tests. Run with: npm test
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ENQUIRY_DAILY_CAP, enquiryTextProblems, evaluateEnquiry } from "./enquiry";
import {
  checkPhone,
  combinePhone,
  isPossibleEmail,
  splitPhone,
} from "./contact";

let failures = 0;
function expectEqual<T>(label: string, actual: T, expected: T) {
  if (actual !== expected) {
    console.error(`FAIL ${label}: expected ${expected}, got ${actual}`);
    failures++;
  } else {
    console.log(`ok   ${label} = ${actual}`);
  }
}

// A bot that filled the hidden field is rejected regardless of count
expectEqual(
  "honeypot.filled",
  evaluateEnquiry({ honeypot: "http://spam", recentCount: 0 }),
  "honeypot",
);
expectEqual(
  "honeypot.whitespaceOnlyIsEmpty",
  evaluateEnquiry({ honeypot: "   ", recentCount: 0 }),
  "ok",
);

// Under the cap → ok; at/over the cap → rate limited
expectEqual("rate.underCap", evaluateEnquiry({ honeypot: "", recentCount: ENQUIRY_DAILY_CAP - 1 }), "ok");
expectEqual("rate.atCap", evaluateEnquiry({ honeypot: "", recentCount: ENQUIRY_DAILY_CAP }), "rateLimited");
expectEqual("rate.overCap", evaluateEnquiry({ honeypot: "", recentCount: ENQUIRY_DAILY_CAP + 3 }), "rateLimited");

// Honeypot takes priority over the rate check
expectEqual(
  "honeypot.beforeRate",
  evaluateEnquiry({ honeypot: "x", recentCount: ENQUIRY_DAILY_CAP + 10 }),
  "honeypot",
);

// ---------- Contact fields: impossible input must be refused ----------

// Omani numbers: exactly 8 digits, starting 9 or 7
expectEqual("phone.om.valid", checkPhone("+968", "9123 4567"), null);
expectEqual("phone.om.tooShort", checkPhone("+968", "565"), "tooShort");
expectEqual("phone.om.tooLong", checkPhone("+968", "912345678"), "tooLong");
expectEqual("phone.om.badPrefix", checkPhone("+968", "12345678"), "mobilePrefix");
expectEqual("phone.om.letters", checkPhone("+968", "9123abcd"), "digits");
// Arabic-Indic digits are accepted the same as Latin ones
expectEqual("phone.om.arabicDigits", checkPhone("+968", "٩١٢٣٤٥٦٧"), null);
// Typing the code into the box as well is forgiven, not rejected
expectEqual("phone.om.codeRepeated", checkPhone("+968", "+968 9123 4567"), null);
expectEqual(
  "phone.om.codeRepeated.stored",
  combinePhone("+968", "+968 9123 4567"),
  "+968 91234567",
);

// A call-back number (the optional box on the enquiry form) may be an Omani
// landline: 8 digits starting with 2. Mobile boxes (agency number for WhatsApp,
// owner number verified by SMS) keep refusing landlines — the default kind.
expectEqual("phone.om.landline.mobileBox", checkPhone("+968", "24123456"), "mobilePrefix");
expectEqual("phone.om.landline.callback", checkPhone("+968", "2412 3456", "callback"), null);
expectEqual("phone.om.mobile.callback", checkPhone("+968", "9123 4567", "callback"), null);
expectEqual("phone.om.mobile7.callback", checkPhone("+968", "7123 4567", "callback"), null);
expectEqual("phone.om.badStart.callback", checkPhone("+968", "12345678", "callback"), "omanPrefix");
expectEqual("phone.om.badStart5.callback", checkPhone("+968", "51234567", "callback"), "omanPrefix");
expectEqual("phone.om.landlineShort.callback", checkPhone("+968", "2412345", "callback"), "tooShort");
expectEqual("phone.om.landlineLong.callback", checkPhone("+968", "241234567", "callback"), "tooLong");
expectEqual(
  "phone.om.landline.callback.stored",
  combinePhone("+968", "+968 2412 3456", "callback"),
  "+968 24123456",
);
expectEqual(
  "phone.om.landline.callback.trunkZero",
  combinePhone("+968", "0096824123456", "callback"),
  "+968 24123456",
);
// Other countries are unaffected by the kind.
expectEqual("phone.ae.callback", checkPhone("+971", "50 123 4567", "callback"), null);
expectEqual("phone.us.callback", checkPhone("+1", "555 123 4567", "callback"), null);

// Per-country lengths: a doubled code or a local trunk zero is cleaned up, not
// stored twice (the "+971 971501234567" bug).
expectEqual("phone.ae.valid", checkPhone("+971", "50 123 4567"), null);
expectEqual("phone.ae.doubledCode", combinePhone("+971", "+971 50 123 4567"), "+971 501234567");
expectEqual("phone.ae.zeroPrefix", combinePhone("+971", "050 123 4567"), "+971 501234567");
expectEqual("phone.ae.intlPrefix", combinePhone("+971", "00971 50 123 4567"), "+971 501234567");
expectEqual("phone.ae.tooLong", checkPhone("+971", "50 123 45678"), "tooLong");
expectEqual("phone.sa.valid", checkPhone("+966", "512345678"), null);
expectEqual("phone.kw.eightDigits", checkPhone("+965", "50012345"), null);
expectEqual("phone.kw.nineDigits", checkPhone("+965", "500123456"), "tooLong");
// Yemeni mobiles are 9 digits (73x/77x/71x xxx xxx), not 8
expectEqual("phone.ye.nineDigits", checkPhone("+967", "73 123 4567"), null);
expectEqual("phone.ye.eightDigits", checkPhone("+967", "7312 3456"), "tooShort");
expectEqual("phone.in.tenDigits", checkPhone("+91", "98765 43210"), null);
expectEqual("phone.in.nineDigits", checkPhone("+91", "98765 4321"), "tooShort");
// USA/Canada numbers have no trunk zero — a leading 0 is not silently dropped
expectEqual("phone.us.noTrunkZero", checkPhone("+1", "0555 123 4567"), "tooLong");

// "Other" keeps an unlisted code working instead of locking the account out
expectEqual("phone.other.code.accepted", checkPhone("+", "998901234567"), null);
expectEqual("phone.other.code.asTyped", combinePhone("+", "998 90 123 4567"), "+998901234567");
expectEqual("phone.other.code.tooLong", checkPhone("+", "1234567890123456"), "tooLong");
expectEqual("phone.split.unlistedCode", splitPhone("+998 90 123 4567").dialCode, "+");
expectEqual("phone.split.unlistedNumber", splitPhone("+998 90 123 4567").number, "998 90 123 4567");

// USA/Canada: exactly 10 digits — a 14-digit number is refused
expectEqual("phone.us.valid", checkPhone("+1", "555 123 4567"), null);
expectEqual("phone.us.tooLong", checkPhone("+1", "5551234567 8901"), "tooLong");
// Any other code: a sane 6–12 digits
expectEqual("phone.gb.tooShort", checkPhone("+44", "12345"), "tooShort");
expectEqual("phone.gb.valid", checkPhone("+44", "7400 123456"), null);
expectEqual("phone.unknownCode", checkPhone("+999", "12345678"), "unknownCode");
// Empty is not this rule's business (the form decides if a phone is required)
expectEqual("phone.empty", checkPhone("+968", "  "), null);

// One combined string is stored, and splits back cleanly for edit forms
expectEqual("phone.combine", combinePhone("+968", "9123 4567"), "+968 91234567");
expectEqual("phone.combine.empty", combinePhone("+968", ""), null);
expectEqual("phone.split.code", splitPhone("+971 501234567").dialCode, "+971");
expectEqual("phone.split.number", splitPhone("+971 501234567").number, "501234567");
expectEqual("phone.split.legacy", splitPhone("91234567").dialCode, "+968");

// Emails must be shaped name@domain.tld — no provider whitelist
expectEqual("email.valid", isPossibleEmail("ahmed@example.com"), true);
expectEqual("email.business", isPossibleEmail("sales@al-mouj.om"), true);
expectEqual("email.noAt", isPossibleEmail("ahmed.example.com"), false);
expectEqual("email.noTld", isPossibleEmail("ahmed@example"), false);
expectEqual("email.trailingDot", isPossibleEmail("ahmed@example."), false);
expectEqual("email.spaces", isPossibleEmail("ahmed @example.com"), false);

// Per-box enquiry checks: each box reports only its own problem, and a box
// that has been fixed reports nothing (so its red ring and note go away).
{
  const keys = (v: object) => Object.keys(v).sort().join(",");
  const empty = enquiryTextProblems({ name: "", email: "", message: "" });
  expectEqual("enquiryBoxes.allEmpty", keys(empty), "email,message,name");
  expectEqual("enquiryBoxes.emptyNameIsRequired", empty.name, "required");
  // The tester's second attempt: name and message filled, email bad →
  // only the email is wrong, and it is a shape problem, not "missing".
  const badEmail = enquiryTextProblems({ name: "سالم البلوشي", email: "salem@", message: "Is it free?" });
  expectEqual("enquiryBoxes.onlyEmailFlagged", keys(badEmail), "email");
  expectEqual("enquiryBoxes.badEmailIsShape", badEmail.email, "shape");
  const allGood = enquiryTextProblems({ name: "Salem", email: "salem@example.com", message: "Hello" });
  expectEqual("enquiryBoxes.allGoodNoProblems", keys(allGood), "");
  expectEqual("enquiryBoxes.spacesOnlyIsEmpty", enquiryTextProblems({ name: "  ", email: "a@b.om", message: "x" }).name, "required");
  expectEqual("enquiryBoxes.messageTooLong", enquiryTextProblems({ name: "a", email: "a@b.om", message: "x".repeat(1001) }).message, "tooLong");
}

// Which box takes which kind of number (read from the source, so a refactor
// that drops the kind is caught): the enquiry form's box and its server action
// accept landlines; the agency number (WhatsApp) and the SMS-verified owner
// number stay mobile-only (the default kind, never "callback").
{
  const src = (p: string) => readFileSync(join(process.cwd(), p), "utf8");
  const enquiryAction = src("src/app/[locale]/(public)/properties/[id]/actions.ts");
  expectEqual("kind.enquiryAction.check", enquiryAction.includes('checkPhone(v.phoneCode, v.phone, "callback")'), true);
  expectEqual("kind.enquiryAction.store", enquiryAction.includes('combinePhone(d.phoneCode, d.phone, "callback")'), true);
  expectEqual("kind.enquiryForm", src("src/components/marketplace/EnquiryCard.tsx").includes('usePhoneField(undefined, "callback")'), true);
  for (const p of [
    "src/app/[locale]/(public)/list-with-us/actions.ts",
    "src/app/[locale]/(public)/list-with-us/AgencySignupForm.tsx",
    "src/app/[locale]/(agency)/agency/actions.ts",
    "src/app/[locale]/(agency)/agency/profile/AgencyProfileForm.tsx",
    "src/lib/phoneVerify.ts",
  ]) {
    expectEqual(`kind.mobileOnly ${p}`, src(p).includes('"callback"'), false);
  }
  // Every mobile-only box is labelled as a mobile, in both languages.
  const en = JSON.parse(src("messages/en.json"));
  const ar = JSON.parse(src("messages/ar.json"));
  expectEqual("label.agency.en", en.agency.signup.phone, "Mobile number");
  expectEqual("label.agency.ar", ar.agency.signup.phone, "رقم الجوال");
  expectEqual("label.ownerVerify.en", /mobile/i.test(en.owner.verify.phoneLabel), true);
  expectEqual("label.ownerVerify.ar", ar.owner.verify.phoneLabel.includes("الجوال"), true);
  expectEqual("label.mobilePrefix.ar.saysMobile", ar.contact.errors.phoneMobilePrefix.includes("الجوال"), true);
  // The enquiry box says it takes either.
  expectEqual("label.enquiry.en", /landline/.test(en.enquiry.phone), true);
  expectEqual("label.enquiry.ar", ar.enquiry.phone.includes("أرضي"), true);
}

if (failures > 0) {
  console.error(`\n${failures} enquiry test(s) failed`);
  process.exit(1);
}
console.log("\nAll enquiry tests passed.");
