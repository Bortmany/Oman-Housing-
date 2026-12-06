// Admin review page: each list of listings awaiting publish is headed for what
// it holds — agency listings and private-owner listings are separate lists,
// named in both languages. (The old single heading said "Agency listings"
// over private-owner listings.) Run with: npm test
import { readFileSync } from "node:fs";
import { join } from "node:path";

let failures = 0;
function expectEqual<T>(label: string, actual: T, expected: T) {
  if (actual !== expected) {
    console.error(`FAIL ${label}: expected ${expected}, got ${actual}`);
    failures++;
  } else {
    console.log(`ok   ${label} = ${actual}`);
  }
}
const read = (p: string) => readFileSync(join(process.cwd(), p), "utf8");
const page = read("src/app/[locale]/(admin)/admin/review/page.tsx");
const en = JSON.parse(read("messages/en.json")).admin.review;
const ar = JSON.parse(read("messages/ar.json")).admin.review;

// Two lists, split on who submitted the listing — each fetched on its own,
// so a long agency queue can never push owner listings off the page.
expectEqual("page.agencyList", page.includes("where: { ...reviewListingWhere, agencyId: { not: null } }"), true);
expectEqual("page.ownerList", page.includes("where: { ...reviewListingWhere, agencyId: null }"), true);
expectEqual("page.agencyHeading", page.includes('t("review.pendingAgencyListings")'), true);
expectEqual("page.ownerHeading", page.includes('t("review.pendingOwnerListings")'), true);
expectEqual("page.oldMixedHeadingGone", page.includes('t("review.pendingListings")'), false);

// Each heading names what its list holds, in English and Arabic.
expectEqual("en.agency", en.pendingAgencyListings, "Agency listings awaiting publish");
expectEqual("en.owner", /private-owner/i.test(en.pendingOwnerListings), true);
expectEqual("en.ownerNotAgency", /agency/i.test(en.pendingOwnerListings), false);
expectEqual("ar.agency", ar.pendingAgencyListings.includes("الوكالات"), true);
expectEqual("ar.owner", ar.pendingOwnerListings.includes("الملّاك") || ar.pendingOwnerListings.includes("الملاك"), true);
expectEqual("ar.ownerNotAgency", ar.pendingOwnerListings.includes("الوكالات"), false);
expectEqual("en.oldKeyRemoved", "pendingListings" in en, false);
expectEqual("ar.oldKeyRemoved", "pendingListings" in ar, false);

if (failures > 0) {
  console.error(`\n${failures} review-heading test(s) failed`);
  process.exit(1);
}
console.log("\nAll review-heading tests passed.");
