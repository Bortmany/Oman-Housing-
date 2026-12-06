// Sample-data locations: every seeded area centre and home must sit on dry,
// built-up land inside the real community it is named after — never in the
// sea, a marina, a lagoon or canal, on a golf course, in a nature reserve, or
// on a motorway — and in a spot that matches its description. Reads
// prisma/seed.ts as text, so the seed itself never runs here.
//
// Why so strict: the first version of this test used plain rectangles, and a
// rectangle round a coastal community contains sea. Four Al Mouj pins sat in
// the water and the test still passed. Now the outlines follow the real
// shoreline (map shapes in seedPlacesGeo.ts, from OpenStreetMap), the water,
// golf courses and reserves are checked separately, and every pin an earlier
// seed got wrong is listed below and must FAIL these checks.
//
// The seed's repair path (moving a sample home from either earlier position,
// never one someone edited) and its closing message are tested here too.
// Run with: npm test
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { checkPhone } from "./contact";
import {
  AL_MOUJ_COAST,
  AL_MOUJ_GOLF_COURSE,
  AL_MOUJ_MARINA,
  AL_MOUJ_OUTLINE,
  AL_MOUJ_WATER,
  EIGHTEEN_NOVEMBER_STREET,
  HAWANA_COAST,
  HAWANA_LAGOONS,
  HAWANA_OUTLINE,
  MUSCAT_EXPRESSWAY,
  MUSCAT_HILLS_GOLF_COURSE,
  MUSCAT_HILLS_OUTLINE,
  MUSCAT_HILLS_WATER,
  QURUM_COAST,
  QURUM_NATURAL_PARK,
  QURUM_NATURE_RESERVE,
  SULTAN_QABOOS_HIGHWAY,
  type LatLng,
  type Ring,
} from "./seedPlacesGeo";
import {
  atPositionWhere,
  previousSeedPositions,
  samePosition,
  seedSummary,
  type SeedRunCounts,
} from "./seedRun";

let failures = 0;
function expectTrue(label: string, cond: boolean) {
  if (!cond) {
    console.error(`FAIL ${label}`);
    failures++;
  } else {
    console.log(`ok   ${label}`);
  }
}

// ---------- geometry ----------

const box = (s: number, w: number, n: number, e: number): Ring => [[s, w], [s, e], [n, e], [n, w]];

function inRing(p: LatLng, ring: Ring): boolean {
  const [lat, lng] = p;
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [y1, x1] = ring[i];
    const [y2, x2] = ring[j];
    if (y1 > lat !== y2 > lat && lng < ((x2 - x1) * (lat - y1)) / (y2 - y1) + x1) inside = !inside;
  }
  return inside;
}

/** Metres from p to the nearest point of any of these lines, and which side of it p is on. */
function nearestLine(p: LatLng, lines: readonly Ring[]): { metres: number; leftSide: boolean } {
  const ky = 111_320;
  const kx = 111_320 * Math.cos((p[0] * Math.PI) / 180);
  let best = { metres: Infinity, leftSide: true };
  // p sits at the origin; points are in metres east (x) and north (y) of it.
  const xy = (q: LatLng) => [(q[1] - p[1]) * kx, (q[0] - p[0]) * ky] as const;
  const leftOf = (a: readonly number[], b: readonly number[]) =>
    (b[0] - a[0]) * -a[1] - (b[1] - a[1]) * -a[0] > 0;
  for (const line of lines) {
    for (let i = 0; i + 1 < line.length; i++) {
      const a = xy(line[i]);
      const b = xy(line[i + 1]);
      const dx = b[0] - a[0], dy = b[1] - a[1];
      const len = dx * dx + dy * dy || 1e-9;
      const t = Math.max(0, Math.min(1, -(a[0] * dx + a[1] * dy) / len));
      const metres = Math.hypot(a[0] + t * dx, a[1] + t * dy);
      if (metres >= best.metres) continue;
      let leftSide = leftOf(a, b);
      // Nearest to a corner: decide with both segments that meet there. Where
      // the shore turns left, the land side is left of both; where it turns
      // right, left of either.
      const corner = t === 0 ? i : t === 1 ? i + 1 : -1;
      if (corner > 0 && corner < line.length - 1) {
        const prev = xy(line[corner - 1]);
        const at = xy(line[corner]);
        const next = xy(line[corner + 1]);
        const turnsLeft =
          (at[0] - prev[0]) * (next[1] - at[1]) - (at[1] - prev[1]) * (next[0] - at[0]) > 0;
        const l1 = leftOf(prev, at);
        const l2 = leftOf(at, next);
        leftSide = turnsLeft ? l1 && l2 : l1 || l2;
      }
      best = { metres, leftSide };
    }
  }
  return best;
}
const metresTo = (p: LatLng, lines: readonly Ring[]) => nearestLine(p, lines).metres;
/** Metres from p to the edge of an area (0 when inside it). */
const metresToArea = (p: LatLng, ring: Ring) => (inRing(p, ring) ? 0 : metresTo(p, [[...ring, ring[0]]]));

// ---------- what each community is (land only) and what is off limits ----------

type Community = {
  /** Built-up land of the community; a point must be inside one of these. */
  land: readonly Ring[];
  /** Water, golf courses, reserves, parks: a point must be inside none. */
  noGo: ReadonlyArray<{ name: string; ring: Ring; holes?: readonly Ring[] }>;
  /** Shorelines (land on the left): a point must be on the land side, 10 m+ in. */
  coast?: readonly Ring[];
  /** Motorways / dual carriageways: a point must be 75 m+ from the road's
   *  centre line (these roads are 40–60 m wide with their slip roads). */
  highways?: ReadonlyArray<{ name: string; lines: readonly Ring[] }>;
};

const COMMUNITIES: Record<string, Community> = {
  "al-mouj": {
    land: [AL_MOUJ_OUTLINE],
    noGo: [
      ...AL_MOUJ_WATER.map((ring, i) => ({ name: `Al Mouj canal/lake ${i + 1}`, ring })),
      { name: "Al Mouj golf course", ring: AL_MOUJ_GOLF_COURSE },
      { name: "Al Mouj marina basin", ring: AL_MOUJ_MARINA },
      // Explicit sea boxes, each checked to be wholly water against the full
      // OpenStreetMap shoreline (sampled every ~10 m):
      { name: "sea off Al Mouj beach", ring: box(23.6262, 58.2752, 23.6280, 58.2790) },
      { name: "sea off the golf course", ring: box(23.6198, 58.2880, 23.6230, 58.2960) },
    ],
    coast: AL_MOUJ_COAST,
    highways: [{ name: "18 November Street", lines: EIGHTEEN_NOVEMBER_STREET }],
  },
  "muscat-hills": {
    land: [MUSCAT_HILLS_OUTLINE],
    noGo: [
      { name: "Muscat Hills golf course", ring: MUSCAT_HILLS_GOLF_COURSE },
      ...MUSCAT_HILLS_WATER.map((ring, i) => ({ name: `Muscat Hills lake ${i + 1}`, ring })),
    ],
  },
  "al-hail": { land: [box(23.618, 58.205, 23.640, 58.228)], noGo: [] },
  qurum: {
    // Qurum Heights and the streets behind Qurum beach (north of the highway).
    land: [[[23.6268, 58.4850], [23.6280, 58.4930], [23.6240, 58.5030], [23.6170, 58.5030], [23.6170, 58.4965], [23.6212, 58.4925], [23.6235, 58.4840]]],
    noGo: [
      { name: "Al Qurm Nature Reserve", ring: QURUM_NATURE_RESERVE },
      { name: "Al Qurm Natural Park", ring: QURUM_NATURAL_PARK },
      // Explicit box wholly inside the reserve (checked every ~20 m):
      { name: "Qurum nature reserve (box)", ring: box(23.6198, 58.4763, 23.6228, 58.4823) },
    ],
    coast: QURUM_COAST,
    highways: [{ name: "Sultan Qaboos Highway", lines: SULTAN_QABOOS_HIGHWAY }],
  },
  "al-khuwair": { land: [box(23.585, 58.425, 23.595, 58.440)], noGo: [] },
  ghubrah: { land: [box(23.5975, 58.4025, 23.6025, 58.4100)], noGo: [] },
  "madinat-sultan-qaboos": { land: [box(23.592, 58.448, 23.604, 58.466)], noGo: [] },
  bausher: {
    // Dolphin Village, and Bausher's streets east of the Bausher dunes.
    land: [box(23.557, 58.396, 23.563, 58.403), box(23.558, 58.411, 23.566, 58.420)],
    noGo: [],
    highways: [{ name: "Muscat Expressway", lines: MUSCAT_EXPRESSWAY }],
  },
  ruwi: { land: [box(23.582, 58.538, 23.596, 58.552)], noGo: [] },
  "salalah-center": { land: [box(17.012, 54.075, 17.024, 54.095)], noGo: [] },
  "hawana-salalah": {
    land: [HAWANA_OUTLINE],
    noGo: HAWANA_LAGOONS.map((l, i) => ({ name: `Hawana lagoon ${i + 1}`, ring: l.outer, holes: l.holes })),
    coast: HAWANA_COAST,
  },
};

/** Every reason this point is NOT a believable spot in this community (empty = fine). */
function problems(slug: string, p: LatLng): string[] {
  const c = COMMUNITIES[slug];
  if (!c) return [`no outline for "${slug}"`];
  const out: string[] = [];
  if (!c.land.some((ring) => inRing(p, ring))) out.push("outside the community's land");
  for (const z of c.noGo) {
    if (inRing(p, z.ring) && !(z.holes ?? []).some((h) => inRing(p, h))) out.push(`in ${z.name}`);
  }
  if (c.coast) {
    const shore = nearestLine(p, c.coast);
    if (!shore.leftSide) out.push(`in the sea (${Math.round(shore.metres)} m off the shore)`);
    else if (shore.metres < 10) out.push("on the waterline");
  }
  for (const h of c.highways ?? []) {
    if (metresTo(p, h.lines) < 75) out.push(`on or beside ${h.name}`);
  }
  return out;
}

// ---------- read the seed ----------

const seed = readFileSync(join(process.cwd(), "prisma", "seed.ts"), "utf8");
const hoodsBlock = seed.slice(seed.indexOf("const NEIGHBORHOODS"), seed.indexOf("// --- Market stats"));

const centres = new Map<string, LatLng>();
for (const m of hoodsBlock.matchAll(/slug: "([a-z-]+)",[^\n]*\n\s*lat: (-?[\d.]+), lng: (-?[\d.]+)/g)) {
  centres.set(m[1], [Number(m[2]), Number(m[3])]);
}
expectTrue("all 11 area centres read", centres.size === 11);

type Home = {
  hood: string;
  title: string;
  at: LatLng;
  firstFix: LatLng;
  oldOffset: { dLat: number; dLng: number };
};
const homes: Home[] = [];
const homeRe =
  /\{ hood: "([a-z-]+)",.*?titleEn: "([^"]+)".*?lat: (-?[\d.]+), lng: (-?[\d.]+), r1Lat: (-?[\d.]+), r1Lng: (-?[\d.]+), oldDLat: (-?[\d.]+), oldDLng: (-?[\d.]+) \}/g;
for (const m of seed.matchAll(homeRe)) {
  homes.push({
    hood: m[1],
    title: m[2],
    at: [Number(m[3]), Number(m[4])],
    firstFix: [Number(m[5]), Number(m[6])],
    oldOffset: { dLat: Number(m[7]), dLng: Number(m[8]) },
  });
}
expectTrue("all 16 sample homes read", homes.length === 16);

const oldCentresBlock = seed.slice(seed.indexOf("const OLD_NEIGHBORHOOD_CENTRES"), seed.indexOf("const NEIGHBORHOODS"));
const oldCentres = new Map<string, { lat: number; lng: number }>();
for (const m of oldCentresBlock.matchAll(/"?([a-z-]+)"?: \{ lat: (-?[\d.]+), lng: (-?[\d.]+) \}/g)) {
  oldCentres.set(m[1], { lat: Number(m[2]), lng: Number(m[3]) });
}
expectTrue("all 11 old area centres read", oldCentres.size === 11);

// ---------- 1. every pin is on believable land ----------

for (const [slug, p] of centres) {
  const why = problems(slug, p);
  expectTrue(`centre ${slug} ${p.join(",")} ${why.length ? why.join("; ") : "on land in the community"}`, why.length === 0);
}
for (const h of homes) {
  const why = problems(h.hood, h.at);
  expectTrue(`home "${h.title}" ${h.at.join(",")} ${why.length ? why.join("; ") : "on land in the community"}`, why.length === 0);
}

// ---------- 2. each description matches its spot ----------

const home = (title: string) => homes.find((h) => h.title === title)!.at;
expectTrue("marina-view flat is on the marina's edge (within 60 m of the basin), on land", (() => {
  const d = metresToArea(home("2BR marina-view apartment, Al Mouj"), AL_MOUJ_MARINA);
  return d > 0 && d <= 60;
})());
expectTrue("golf-course villa is beside the course (within 250 m), not on it", (() => {
  const d = metresToArea(home("4BR golf-course villa, Al Mouj"), AL_MOUJ_GOLF_COURSE);
  return d > 0 && d <= 250;
})());
expectTrue("Muscat Hills villa is beside the course (within 150 m), not on it", (() => {
  const d = metresToArea(home("3BR villa with pool, Muscat Hills"), MUSCAT_HILLS_GOLF_COURSE);
  return d > 0 && d <= 150;
})());
expectTrue("fairway flat overlooks the course (within 60 m), not on it", (() => {
  const d = metresToArea(home("2BR fairway apartment, Muscat Hills"), MUSCAT_HILLS_GOLF_COURSE);
  return d > 0 && d <= 60;
})());
expectTrue("'near Qurum beach' is within walking distance of the shore (under 800 m)", metresTo(home("5BR family villa near Qurum beach"), QURUM_COAST) < 800);
expectTrue("Hawana beach villa is a short walk from the beach (under 250 m)", metresTo(home("3BR beach villa, Hawana Salalah"), HAWANA_COAST) < 250);
expectTrue("Hawana lagoon flat is by a lagoon (within 120 m)", (() => {
  const p = home("1BR lagoon apartment, Hawana Salalah");
  return Math.min(...HAWANA_LAGOONS.map((l) => metresToArea(p, l.outer))) <= 120;
})());
expectTrue("Bausher flat is well clear of the Muscat Expressway (300 m+)", metresTo(home("1BR apartment, Bausher"), MUSCAT_EXPRESSWAY) >= 300);

// ---------- 3. the pins earlier seeds got wrong must fail these checks ----------
// (If any of these passed, the test would be giving false comfort again.)

const KNOWN_BAD: Array<[string, string, LatLng]> = [
  ["al-mouj", "round-1 1BR garden apartment (in the sea off the beach)", [23.6265, 58.2760]],
  ["al-mouj", "round-1 golf-course villa (sea between the breakwaters)", [23.6205, 58.2900]],
  ["al-mouj", "round-1 marina-view apartment (in the marina basin)", [23.6315, 58.2690]],
  ["al-mouj", "round-1 Al Mouj centre (on the waterline)", [23.6270, 58.2750]],
  ["al-mouj", "original Al Mouj centre (in the sea)", [23.6435, 58.2645]],
  ["muscat-hills", "round-1 villa with pool (on a fairway)", [23.5740, 58.3020]],
  ["muscat-hills", "round-1 fairway apartment (on the course)", [23.5700, 58.3010]],
  ["muscat-hills", "round-1 Muscat Hills centre (on the course)", [23.5720, 58.3000]],
  ["muscat-hills", "original Muscat Hills centre (airport side)", [23.6010, 58.2985]],
  ["qurum", "round-1 'Qurum heights' (inside the nature reserve)", [23.6195, 58.4840]],
  ["qurum", "round-1 'near Qurum beach' (2 km inland by a showroom)", [23.6130, 58.5010]],
  ["qurum", "round-1 Qurum centre (beside the highway, inland)", [23.6060, 58.4990]],
  ["bausher", "round-1 Bausher flat (by the Muscat Expressway)", [23.5680, 58.4010]],
  ["bausher", "round-1 Bausher centre (Oman Mall car park by the expressway)", [23.5700, 58.4040]],
  ["hawana-salalah", "original Hawana centre (empty desert)", [17.0370, 54.2420]],
];
for (const [slug, label, p] of KNOWN_BAD) {
  const why = problems(slug, p);
  expectTrue(`rejects ${label}: ${why.join("; ") || "NOT REJECTED"}`, why.length > 0);
}

// ---------- 4. the seed's repair path ----------
// A sample home still EXACTLY where the original seed or the first correction
// put it is moved; any other spot (someone edited it) is left alone.

for (const h of homes) {
  const now = { lat: h.at[0], lng: h.at[1] };
  const oldCentre = oldCentres.get(h.hood);
  const earlier = previousSeedPositions(now, { lat: h.firstFix[0], lng: h.firstFix[1] }, oldCentre, h.oldOffset);
  const original = oldCentre && { lat: oldCentre.lat + h.oldOffset.dLat, lng: oldCentre.lng + h.oldOffset.dLng };
  expectTrue(`repair "${h.title}" knows its original spot`, !!original && earlier.some((e) => samePosition(e, original)));
  expectTrue(`repair "${h.title}" knows its round-1 spot`, earlier.some((e) => samePosition(e, { lat: h.firstFix[0], lng: h.firstFix[1] })));
  expectTrue(`repair "${h.title}" never targets its new spot`, !earlier.some((e) => samePosition(e, now)));
  expectTrue(`"${h.title}" actually moved this round`, !samePosition(now, { lat: h.firstFix[0], lng: h.firstFix[1] }));
}
{
  const fix = { lat: 23.6315, lng: 58.269 };
  const w = atPositionWhere(fix);
  const matches = (p: { lat: number; lng: number }) =>
    p.lat >= w.lat.gte && p.lat <= w.lat.lte && p.lng >= w.lng.gte && p.lng <= w.lng.lte;
  expectTrue("repair matches a home still exactly at an old spot", matches({ lat: 23.6315, lng: 58.269 }));
  expectTrue("repair matches it through float noise", matches({ lat: 23.6315 + 4e-9, lng: 58.269 - 4e-9 }));
  expectTrue("repair leaves a home someone moved 5 m alone", !matches({ lat: 23.63155, lng: 58.269 }));
  expectTrue("repair leaves a home someone moved 100 m alone", !matches({ lat: 23.6306, lng: 58.269 }));
}
expectTrue(
  "repair only touches unverified sample homes with the seed's own note",
  /titleEn: p\.titleEn,\s*sourceNote: SAMPLE_PROPERTY_NOTE,\s*isSample: true,\s*verifiedAt: null,\s*\.\.\.atPositionWhere\(spot\)/.test(seed),
);

// ---------- 5. the sample agency's phone is a mobile its own form accepts ----------

const agencyPhone = /const SAMPLE_AGENCY_PHONE = "\+968 ([\d ]+)"/.exec(seed)?.[1] ?? "";
expectTrue(`sample agency phone +968 ${agencyPhone} passes the agency sign-up check`, agencyPhone !== "" && checkPhone("+968", agencyPhone) === null);
expectTrue("sample agency is created with that phone", /phone: SAMPLE_AGENCY_PHONE,/.test(seed));
expectTrue("old landline is repaired only when still exactly the old value", /where: \{ slug: "bay-estates", phone: OLD_SAMPLE_AGENCY_PHONE \}/.test(seed));

// ---------- 6. the closing message reports what actually changed ----------

const quiet: SeedRunCounts = {
  governorates: 2, cities: 4, neighborhoods: 11,
  stats: 0, properties: 0, listings: 0, valuations: 0,
  agencyCreated: false, agencyLoginCreated: false, agencyPhoneFixed: false,
  agencyListingHandedOver: false, enquiryCreated: false,
  reflagged: { stats: 0, properties: 0, listings: 0, valuations: 0 },
  movedHomes: 0,
};
const rerun = seedSummary(quiet);
expectTrue("re-run message does not claim a new agency", !/agency/i.test(rerun));
expectTrue("re-run message does not claim a new enquiry", !/enquiry/i.test(rerun));
expectTrue("re-run message says nothing was added", /nothing new/.test(rerun));
const fresh = seedSummary({
  ...quiet, stats: 456, properties: 16, listings: 18, valuations: 6,
  agencyCreated: true, agencyLoginCreated: true, agencyListingHandedOver: true, enquiryCreated: true,
});
expectTrue("fresh message counts the homes", fresh.includes("+16 sample homes"));
expectTrue("fresh message names the agency", fresh.includes("+1 sample agency"));
expectTrue("fresh message names the enquiry", fresh.includes("+1 sample enquiry"));
const repaired = seedSummary({ ...quiet, movedHomes: 3, agencyPhoneFixed: true });
expectTrue("repair message counts moved homes", repaired.includes("3 sample homes moved"));
expectTrue("repair message mentions the phone fix", repaired.includes("phone changed to a mobile"));

if (failures > 0) {
  console.error(`\n${failures} seed-location test(s) failed`);
  process.exit(1);
}
console.log("\nAll seed-location tests passed.");
