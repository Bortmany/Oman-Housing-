// Phone header link row: an arrow shows at whichever edge still hides links,
// in English (left-to-right) and Arabic (right-to-left). Run with: npm test
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { hiddenEdges, scrollStep } from "./navScroll";

let failures = 0;
function expectEqual<T>(label: string, actual: T, expected: T) {
  if (actual !== expected) {
    console.error(`FAIL ${label}: expected ${expected}, got ${actual}`);
    failures++;
  } else {
    console.log(`ok   ${label} = ${actual}`);
  }
}
const show = (e: { start: boolean; end: boolean }) => `${e.start ? "start" : "-"}/${e.end ? "end" : "-"}`;

// 390 px phone: the row is 390 wide but its links need 520 px.
expectEqual("fits.noArrows", show(hiddenEdges(0, 390, 390)), "-/-");
expectEqual("ltr.atStart.moreAtEnd", show(hiddenEdges(0, 520, 390)), "-/end");
expectEqual("ltr.middle.both", show(hiddenEdges(60, 520, 390)), "start/end");
expectEqual("ltr.atEnd.backOnly", show(hiddenEdges(130, 520, 390)), "start/-");
// Arabic: scrollLeft goes negative toward the end (browsers' RTL convention).
expectEqual("rtl.atStart.moreAtEnd", show(hiddenEdges(0, 520, 390)), "-/end");
expectEqual("rtl.middle.both", show(hiddenEdges(-60, 520, 390)), "start/end");
expectEqual("rtl.atEnd.backOnly", show(hiddenEdges(-130, 520, 390)), "start/-");
// Sub-pixel rounding never leaves a stray arrow.
expectEqual("rounding.atEnd", show(hiddenEdges(129.4, 520, 390)), "start/-");
expectEqual("rounding.atStart", show(hiddenEdges(-0.6, 520, 390)), "-/end");

// The arrow scrolls toward the end: right in English, left in Arabic.
expectEqual("step.ltr.towardEnd", scrollStep(true, false, 390) > 0, true);
expectEqual("step.ltr.back", scrollStep(false, false, 390) < 0, true);
expectEqual("step.rtl.towardEnd", scrollStep(true, true, 390) < 0, true);
expectEqual("step.rtl.back", scrollStep(false, true, 390) > 0, true);
expectEqual("step.size", Math.abs(scrollStep(true, false, 390)), 273);

// The header really uses it, and every signed-in link sits inside it.
{
  const header = readFileSync(join(process.cwd(), "src/components/layout/Header.tsx"), "utf8");
  const inner = header.slice(header.indexOf("<ScrollableNav"), header.indexOf("</ScrollableNav>"));
  for (const href of ["/properties", "/market", "/calculators", "/account/listings", "/favorites"]) {
    expectEqual(`header.link.inScrollRow ${href}`, inner.includes(`href="${href}"`), true);
  }
  // At 360 px the site name is read out but not shown, so row 1 stays one line.
  expectEqual("header.nameHiddenUnder380", header.includes("max-[379px]:sr-only"), true);
  const nav = readFileSync(join(process.cwd(), "src/components/layout/ScrollableNav.tsx"), "utf8");
  // Logical sides (start/end), and the chevron mirrored in Arabic.
  expectEqual("nav.logicalSides", nav.includes("start-0") && nav.includes("end-0"), true);
  expectEqual("nav.noPhysicalSides", /\b(left|right)-0\b/.test(nav), false);
  expectEqual("nav.chevronMirrors", nav.includes("rtl:rotate-180"), true);
}

if (failures > 0) {
  console.error(`\n${failures} nav-scroll test(s) failed`);
  process.exit(1);
}
console.log("\nAll nav-scroll tests passed.");
