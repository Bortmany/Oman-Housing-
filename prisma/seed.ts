import { PrismaClient, PropertyType, OwnershipEligibility } from "@prisma/client";
import bcrypt from "bcryptjs";
import {
  atPositionWhere,
  checkSeedPassword,
  checkSeedRun,
  planSeedLogins,
  previousSeedPositions,
  SEED_ADMIN_EMAIL,
  SEED_AGENCY_EMAIL,
  SEED_PASSWORD_NOTE,
  seedSummary,
} from "../src/lib/seedRun";

const prisma = new PrismaClient();

// ---------------------------------------------------------------------------
// Seed data. IMPORTANT: every market figure, property, listing and valuation
// below is INVENTED SAMPLE DATA so the site demonstrates itself. Every one is
// written with `isSample: true`, so the site badges it "Sample data" (no
// confidence percentage) and hides it once a real row exists for the same
// place, type and month (listings/properties: once a real live listing exists
// in the same neighbourhood and type) — see src/lib/db/sampleData.ts.
// The provenance/confidence values stored on these rows are kept only because
// the columns require them; they are never shown for sample rows, and they are
// never VERIFIED or OFFICIAL_STAT.
//
// Re-running the seed is idempotent: it skips rows that already exist, and
// re-flags as sample any seeded row that an older seed wrote without the flag
// (matched on the exact seed note text AND the seed's own values, so a row the
// admin has since rewritten is never turned back into sample).
// ---------------------------------------------------------------------------

const SAMPLE_STAT_NOTE = "Sample data for demonstration — replace with real figures.";
const SAMPLE_PROPERTY_NOTE = "Sample record for demonstration.";
const SAMPLE_VALUATION_NOTE =
  "Sample AI-estimated valuation for demonstration; not a professional appraisal.";
// The sample agency's number: a (made-up) Omani MOBILE, as its sign-up form
// requires. The landline an older seed used is kept only to repair it.
const SAMPLE_AGENCY_PHONE = "+968 9100 0142";
const OLD_SAMPLE_AGENCY_PHONE = "+968 2400 0000";

const GOVERNORATES = [
  { slug: "muscat", nameEn: "Muscat", nameAr: "مسقط" },
  { slug: "dhofar", nameEn: "Dhofar", nameAr: "ظفار" },
];

const CITIES = [
  { slug: "seeb", nameEn: "Seeb", nameAr: "السيب", governorate: "muscat" },
  { slug: "bawshar", nameEn: "Bawshar", nameAr: "بوشر", governorate: "muscat" },
  { slug: "muttrah", nameEn: "Muttrah", nameAr: "مطرح", governorate: "muscat" },
  { slug: "salalah", nameEn: "Salalah", nameAr: "صلالة", governorate: "dhofar" },
];

type SeedNeighborhood = {
  slug: string;
  nameEn: string;
  nameAr: string;
  city: string;
  lat: number;
  lng: number;
  isITC?: boolean;
  // sample baselines for generated stats (OMR)
  apt?: { price: number; rent: number; sqm: number };
  villa?: { price: number; rent: number; sqm: number };
};

// The area centres an older seed used (several were off: Al Mouj's was in
// the sea, Muscat Hills' on the airport, Hawana Salalah's in the desert).
// Kept only so the repair step below can recognise a home the old seed placed
// and has not been touched since. Never used for anything new.
const OLD_NEIGHBORHOOD_CENTRES: Record<string, { lat: number; lng: number }> = {
  "al-mouj": { lat: 23.6435, lng: 58.2645 },
  "muscat-hills": { lat: 23.6010, lng: 58.2985 },
  "al-hail": { lat: 23.6470, lng: 58.1960 },
  qurum: { lat: 23.6090, lng: 58.4780 },
  "al-khuwair": { lat: 23.6000, lng: 58.4350 },
  ghubrah: { lat: 23.5940, lng: 58.4000 },
  "madinat-sultan-qaboos": { lat: 23.5985, lng: 58.4266 },
  bausher: { lat: 23.5770, lng: 58.3990 },
  ruwi: { lat: 23.5940, lng: 58.5450 },
  "salalah-center": { lat: 17.0190, lng: 54.0890 },
  "hawana-salalah": { lat: 17.0370, lng: 54.2420 },
};

// Area centres: a building or residential street inside each named community
// — never water, a highway, a golf fairway or a reserve. Each point was checked
// in November 2026 against OpenStreetMap (the map tiles, a reverse lookup, and
// the community's own outlines); src/lib/seedPlaces.test.ts keeps them there.
// Re-running the seed updates them.
const NEIGHBORHOODS: SeedNeighborhood[] = [
  {
    slug: "al-mouj", nameEn: "Al Mouj", nameAr: "الموج", city: "seeb",
    lat: 23.6262, lng: 58.2724, isITC: true,
    apt: { price: 120_000, rent: 650, sqm: 105 },
    villa: { price: 400_000, rent: 1_800, sqm: 320 },
  },
  {
    slug: "muscat-hills", nameEn: "Muscat Hills", nameAr: "تلال مسقط", city: "seeb",
    lat: 23.5662, lng: 58.3089, isITC: true,
    apt: { price: 85_000, rent: 500, sqm: 100 },
    villa: { price: 300_000, rent: 1_400, sqm: 300 },
  },
  {
    slug: "al-hail", nameEn: "Al Hail", nameAr: "الحيل", city: "seeb",
    lat: 23.6359, lng: 58.2218,
    apt: { price: 40_000, rent: 280, sqm: 95 },
    villa: { price: 160_000, rent: 700, sqm: 300 },
  },
  {
    slug: "qurum", nameEn: "Qurum", nameAr: "القرم", city: "bawshar",
    lat: 23.6205, lng: 58.4987,
    apt: { price: 70_000, rent: 450, sqm: 100 },
    villa: { price: 350_000, rent: 1_500, sqm: 350 },
  },
  {
    slug: "al-khuwair", nameEn: "Al Khuwair", nameAr: "الخوير", city: "bawshar",
    lat: 23.5896, lng: 58.4339,
    apt: { price: 55_000, rent: 375, sqm: 95 },
    villa: { price: 200_000, rent: 900, sqm: 300 },
  },
  {
    slug: "ghubrah", nameEn: "Al Ghubrah", nameAr: "الغبرة", city: "bawshar",
    lat: 23.6018, lng: 58.4062,
    apt: { price: 60_000, rent: 400, sqm: 100 },
    villa: { price: 220_000, rent: 1_000, sqm: 310 },
  },
  {
    slug: "madinat-sultan-qaboos", nameEn: "Madinat Sultan Qaboos", nameAr: "مدينة السلطان قابوس", city: "bawshar",
    lat: 23.5982, lng: 58.4572,
    apt: { price: 75_000, rent: 500, sqm: 105 },
    villa: { price: 320_000, rent: 1_400, sqm: 340 },
  },
  {
    slug: "bausher", nameEn: "Bausher", nameAr: "بوشر", city: "bawshar",
    lat: 23.5616, lng: 58.4132,
    apt: { price: 45_000, rent: 300, sqm: 95 },
    villa: { price: 180_000, rent: 750, sqm: 300 },
  },
  {
    slug: "ruwi", nameEn: "Ruwi", nameAr: "روي", city: "muttrah",
    lat: 23.5880, lng: 58.5441,
    apt: { price: 35_000, rent: 250, sqm: 85 },
  },
  {
    slug: "salalah-center", nameEn: "Salalah Center", nameAr: "وسط صلالة", city: "salalah",
    lat: 17.0184, lng: 54.0818,
    apt: { price: 30_000, rent: 200, sqm: 95 },
    villa: { price: 120_000, rent: 500, sqm: 320 },
  },
  {
    slug: "hawana-salalah", nameEn: "Hawana Salalah", nameAr: "هوانا صلالة", city: "salalah",
    lat: 17.0307, lng: 54.2984, isITC: true,
    apt: { price: 90_000, rent: 550, sqm: 100 },
    villa: { price: 280_000, rent: 1_300, sqm: 300 },
  },
];

const MONTHS_OF_HISTORY = 24;
// Fixed anchor so re-running the seed is idempotent.
const LAST_PERIOD = new Date(Date.UTC(2026, 5, 1)); // June 2026

/** Deterministic gentle trend: ~3%/year growth plus a small seasonal wobble. */
function trendFactor(monthsAgo: number, phase: number): number {
  const growth = Math.pow(1.03, -monthsAgo / 12);
  const wobble = 1 + 0.015 * Math.sin((monthsAgo + phase) / 3.5);
  return growth * wobble;
}

function round3(n: number): number {
  return Math.round(n * 1000) / 1000;
}

/** Stop with a plain message, before (or instead of) any write. */
class SeedStop extends Error {}

/** Until the guard has said "local", treat the run as live (for how much
 *  of an unexpected error is shown). */
let confirmedLocal = false;
/** The address alone names this computer (the server has not confirmed it
 *  yet) — used only to word a connection failure plainly. */
let addressLocal = false;

async function main() {
  // --- Live-site guard (src/lib/seedRun.ts, tested in seedGuard.test.ts) ----
  // Everything below runs BEFORE the first write. A live run (another
  // computer's database, production mode, or a Railway setting) needs
  // SEED_LIVE_CONFIRM=first-time-setup; local runs need nothing new.
  const envCheck = checkSeedRun(process.env);
  if (!envCheck.ok) throw new SeedStop(envCheck.message);
  let live = envCheck.live;
  if (!live) {
    addressLocal = true;
    // The address says "this computer" — ask the server too, so a live
    // database tunnelled to a port here is not mistaken for a local one.
    const rows = await prisma.$queryRaw<{ addr: string | null }[]>`SELECT inet_server_addr()::text AS addr`;
    const serverCheck = checkSeedRun(process.env, rows[0]?.addr ?? null);
    if (!serverCheck.ok) throw new SeedStop(serverCheck.message);
    live = serverCheck.live;
  }
  confirmedLocal = !live;
  console.log(live ? "Seeding the LIVE site (confirmed with SEED_LIVE_CONFIRM)…" : "Seeding…");

  // --- Logins ----------------------------------------------------------------
  // Never give administrator rights to an existing account; on a live run,
  // create no login once any administrator exists, and never the sample
  // agency login.
  const adminEmailUser = await prisma.user.findUnique({
    where: { email: SEED_ADMIN_EMAIL },
    select: { role: true },
  });
  const plan = planSeedLogins(live, {
    adminEmailRole: adminEmailUser?.role ?? null,
    anyAdminExists: (await prisma.user.count({ where: { role: "ADMIN" } })) > 0,
    agencyLoginExists: (await prisma.user.count({ where: { email: SEED_AGENCY_EMAIL } })) > 0,
  });
  if (!plan.ok) throw new SeedStop(plan.message);

  // The password protects whichever logins this run creates. It is needed
  // only when a login is created — a re-run that creates none (e.g. after
  // SEED_ADMIN_PASSWORD was deleted from Railway, as GO-LIVE.md asks) still
  // runs the sample-data repairs.
  const adminPassword = process.env.SEED_ADMIN_PASSWORD;
  if (plan.createAdmin || plan.createAgencyLogin) {
    const problem = checkSeedPassword(adminPassword);
    if (problem) throw new SeedStop(problem);
  }

  // --- Admin user (first write) ----------------------------------------------
  if (plan.createAdmin) {
    await prisma.user.create({
      data: {
        email: SEED_ADMIN_EMAIL,
        name: "Owner",
        role: "ADMIN",
        passwordHash: await bcrypt.hash(adminPassword as string, 10),
      },
    });
  }

  // --- Locations -------------------------------------------------------------
  const govIds = new Map<string, string>();
  for (const g of GOVERNORATES) {
    const row = await prisma.governorate.upsert({
      where: { slug: g.slug },
      update: { nameEn: g.nameEn, nameAr: g.nameAr },
      create: g,
    });
    govIds.set(g.slug, row.id);
  }

  const cityIds = new Map<string, string>();
  for (const c of CITIES) {
    const row = await prisma.city.upsert({
      where: { slug: c.slug },
      update: { nameEn: c.nameEn, nameAr: c.nameAr },
      create: {
        slug: c.slug,
        nameEn: c.nameEn,
        nameAr: c.nameAr,
        governorateId: govIds.get(c.governorate)!,
      },
    });
    cityIds.set(c.slug, row.id);
  }

  const hoodIds = new Map<string, string>();
  for (const n of NEIGHBORHOODS) {
    const row = await prisma.neighborhood.upsert({
      where: { slug: n.slug },
      update: {
        nameEn: n.nameEn,
        nameAr: n.nameAr,
        lat: n.lat,
        lng: n.lng,
        isITC: n.isITC ?? false,
      },
      create: {
        slug: n.slug,
        nameEn: n.nameEn,
        nameAr: n.nameAr,
        cityId: cityIds.get(n.city)!,
        lat: n.lat,
        lng: n.lng,
        isITC: n.isITC ?? false,
      },
    });
    hoodIds.set(n.slug, row.id);
  }

  // --- Market stats (sample history) ------------------------------------------
  let statCount = 0;
  for (const [hoodIndex, n] of NEIGHBORHOODS.entries()) {
    const segments: Array<[PropertyType, NonNullable<SeedNeighborhood["apt"]>]> = [];
    if (n.apt) segments.push([PropertyType.APARTMENT, n.apt]);
    if (n.villa) segments.push([PropertyType.VILLA, n.villa]);

    for (const [type, base] of segments) {
      for (let m = 0; m < MONTHS_OF_HISTORY; m++) {
        const periodStart = new Date(
          Date.UTC(LAST_PERIOD.getUTCFullYear(), LAST_PERIOD.getUTCMonth() - m, 1),
        );
        const f = trendFactor(m, hoodIndex * 2 + (type === "VILLA" ? 1 : 0));
        const price = round3(base.price * f);
        const rent = round3(base.rent * f);
        const yieldPct = Math.round(((rent * 12) / price) * 10000) / 100;

        const existing = await prisma.marketStat.findFirst({
          where: {
            neighborhoodId: hoodIds.get(n.slug)!,
            propertyType: type,
            periodStart,
            governorateId: null,
            cityId: null,
          },
          select: { id: true },
        });
        if (existing) continue;

        // Stored provenance kept as before (recent 6 months AI_ESTIMATED, older
        // USER_SUBMITTED); the isSample flag is what the site shows. No fake
        // "official" figures.
        const recent = m < 6;
        await prisma.marketStat.create({
          data: {
            neighborhoodId: hoodIds.get(n.slug)!,
            propertyType: type,
            periodStart,
            avgSalePrice: price,
            avgRentMonthly: rent,
            avgPricePerSqm: round3(price / base.sqm),
            grossYieldPct: yieldPct,
            sampleSize: 8 + ((hoodIndex + m) % 7),
            provenance: recent ? "AI_ESTIMATED" : "USER_SUBMITTED",
            confidence: recent ? 0.35 : 0.4,
            sourceNote: SAMPLE_STAT_NOTE,
            isSample: true,
          },
        });
        statCount++;
      }
    }
  }

  // Repair: flag seeded figures an older seed wrote without the sample mark.
  // Only rows still exactly as the seed wrote them (note, source, confidence,
  // never verified) — an admin write through upsertMarketStat changes these.
  const flaggedStats = await prisma.marketStat.updateMany({
    where: {
      isSample: false,
      sourceNote: SAMPLE_STAT_NOTE,
      verifiedAt: null,
      OR: [
        { provenance: "AI_ESTIMATED", confidence: 0.35 },
        { provenance: "USER_SUBMITTED", confidence: 0.4 },
      ],
    },
    data: { isSample: true },
  });

  // --- Sample properties -------------------------------------------------------
  const SAMPLE_PROPERTIES: Array<{
    hood: string;
    type: PropertyType;
    titleEn: string;
    titleAr: string;
    beds: number | null;
    baths: number | null;
    sqm: number;
    year: number;
    // Where the home actually is: a building or residential street inside the
    // named community that fits its description (the marina-view flat on the
    // marina's quay, the golf villa on a street beside the course, the beach
    // villa within walking distance of the beach). Each point was checked in
    // November 2026 on the map tiles and by reverse lookup against
    // OpenStreetMap; src/lib/seedPlaces.test.ts keeps them on land.
    lat: number;
    lng: number;
    // Where the first correction (November 2026, round 1) put it — several of
    // those were still wrong (Al Mouj's in the sea). Used only by the repair.
    r1Lat: number;
    r1Lng: number;
    // Where the original seed put it (its area's old centre + these offsets) —
    // used only to move a home the seed itself misplaced; see the repair below.
    oldDLat: number;
    oldDLng: number;
  }> = [
    { hood: "al-mouj", type: "APARTMENT", titleEn: "2BR marina-view apartment, Al Mouj", titleAr: "شقة غرفتين بإطلالة على المارينا، الموج", beds: 2, baths: 2, sqm: 110, year: 2019, lat: 23.6303, lng: 58.2688, r1Lat: 23.6315, r1Lng: 58.2690, oldDLat: 0.002, oldDLng: 0.003 },
    { hood: "al-mouj", type: "APARTMENT", titleEn: "1BR garden apartment, Al Mouj", titleAr: "شقة غرفة واحدة مع حديقة، الموج", beds: 1, baths: 1, sqm: 75, year: 2021, lat: 23.6284, lng: 58.2701, r1Lat: 23.6265, r1Lng: 58.2760, oldDLat: -0.001, oldDLng: 0.004 },
    { hood: "al-mouj", type: "VILLA", titleEn: "4BR golf-course villa, Al Mouj", titleAr: "فيلا 4 غرف على ملعب الجولف، الموج", beds: 4, baths: 5, sqm: 380, year: 2018, lat: 23.6178, lng: 58.2847, r1Lat: 23.6205, r1Lng: 58.2900, oldDLat: 0.003, oldDLng: -0.002 },
    { hood: "muscat-hills", type: "VILLA", titleEn: "3BR villa with pool, Muscat Hills", titleAr: "فيلا 3 غرف مع مسبح، تلال مسقط", beds: 3, baths: 4, sqm: 310, year: 2016, lat: 23.5730, lng: 58.3114, r1Lat: 23.5740, r1Lng: 58.3020, oldDLat: 0.001, oldDLng: 0.002 },
    { hood: "muscat-hills", type: "APARTMENT", titleEn: "2BR fairway apartment, Muscat Hills", titleAr: "شقة غرفتين مطلة على الملعب، تلال مسقط", beds: 2, baths: 2, sqm: 105, year: 2017, lat: 23.5649, lng: 58.3062, r1Lat: 23.5700, r1Lng: 58.3010, oldDLat: -0.002, oldDLng: 0.001 },
    { hood: "qurum", type: "VILLA", titleEn: "5BR family villa near Qurum beach", titleAr: "فيلا عائلية 5 غرف قرب شاطئ القرم", beds: 5, baths: 6, sqm: 420, year: 2010, lat: 23.6260, lng: 58.4859, r1Lat: 23.6130, r1Lng: 58.5010, oldDLat: 0.002, oldDLng: 0.002 },
    { hood: "qurum", type: "APARTMENT", titleEn: "3BR apartment, Qurum heights", titleAr: "شقة 3 غرف، مرتفعات القرم", beds: 3, baths: 3, sqm: 140, year: 2014, lat: 23.6215, lng: 58.4984, r1Lat: 23.6195, r1Lng: 58.4840, oldDLat: -0.001, oldDLng: -0.003 },
    { hood: "al-khuwair", type: "APARTMENT", titleEn: "2BR apartment near ministries, Al Khuwair", titleAr: "شقة غرفتين قرب الوزارات، الخوير", beds: 2, baths: 2, sqm: 95, year: 2015, lat: 23.5888, lng: 58.4315, r1Lat: 23.5890, r1Lng: 58.4320, oldDLat: 0.001, oldDLng: 0.001 },
    { hood: "ghubrah", type: "APARTMENT", titleEn: "2BR apartment, Al Ghubrah North", titleAr: "شقة غرفتين، الغبرة الشمالية", beds: 2, baths: 2, sqm: 100, year: 2018, lat: 23.6002, lng: 58.4050, r1Lat: 23.5990, r1Lng: 58.4010, oldDLat: 0.002, oldDLng: -0.001 },
    { hood: "madinat-sultan-qaboos", type: "VILLA", titleEn: "4BR villa, Madinat Sultan Qaboos", titleAr: "فيلا 4 غرف، مدينة السلطان قابوس", beds: 4, baths: 4, sqm: 350, year: 2008, lat: 23.5974, lng: 58.4592, r1Lat: 23.5970, r1Lng: 58.4580, oldDLat: -0.002, oldDLng: 0.002 },
    { hood: "bausher", type: "APARTMENT", titleEn: "1BR apartment, Bausher", titleAr: "شقة غرفة واحدة، بوشر", beds: 1, baths: 1, sqm: 70, year: 2020, lat: 23.5602, lng: 58.4007, r1Lat: 23.5680, r1Lng: 58.4010, oldDLat: 0.001, oldDLng: 0.003 },
    { hood: "al-hail", type: "VILLA", titleEn: "3BR townhouse-style villa, Al Hail South", titleAr: "فيلا بطراز تاون هاوس 3 غرف، الحيل الجنوبية", beds: 3, baths: 3, sqm: 280, year: 2019, lat: 23.6253, lng: 58.2149, r1Lat: 23.6250, r1Lng: 58.2150, oldDLat: -0.001, oldDLng: 0.002 },
    { hood: "ruwi", type: "APARTMENT", titleEn: "2BR apartment, Ruwi high street", titleAr: "شقة غرفتين، شارع روي الرئيسي", beds: 2, baths: 1, sqm: 85, year: 2005, lat: 23.5900, lng: 58.5449, r1Lat: 23.5900, r1Lng: 58.5440, oldDLat: 0.001, oldDLng: -0.001 },
    { hood: "salalah-center", type: "VILLA", titleEn: "4BR villa, central Salalah", titleAr: "فيلا 4 غرف، وسط صلالة", beds: 4, baths: 4, sqm: 340, year: 2012, lat: 17.0193, lng: 54.0838, r1Lat: 17.0195, r1Lng: 54.0895, oldDLat: 0.002, oldDLng: 0.001 },
    { hood: "hawana-salalah", type: "APARTMENT", titleEn: "1BR lagoon apartment, Hawana Salalah", titleAr: "شقة غرفة واحدة على البحيرة، هوانا صلالة", beds: 1, baths: 1, sqm: 80, year: 2019, lat: 17.0339, lng: 54.3004, r1Lat: 17.0345, r1Lng: 54.3000, oldDLat: 0.001, oldDLng: 0.002 },
    { hood: "hawana-salalah", type: "VILLA", titleEn: "3BR beach villa, Hawana Salalah", titleAr: "فيلا شاطئية 3 غرف، هوانا صلالة", beds: 3, baths: 3, sqm: 290, year: 2020, lat: 17.0291, lng: 54.2940, r1Lat: 17.0310, r1Lng: 54.3040, oldDLat: -0.001, oldDLng: 0.003 },
  ];

  let propCount = 0;
  for (const p of SAMPLE_PROPERTIES) {
    const existing = await prisma.property.findFirst({
      where: { titleEn: p.titleEn },
      select: { id: true },
    });
    if (existing) continue;

    const hood = NEIGHBORHOODS.find((n) => n.slug === p.hood)!;
    const ownership: OwnershipEligibility = hood.isITC
      ? "FOREIGN_ITC"
      : "OMANI_ONLY";

    await prisma.property.create({
      data: {
        neighborhoodId: hoodIds.get(p.hood)!,
        type: p.type,
        ownership,
        titleEn: p.titleEn,
        titleAr: p.titleAr,
        bedrooms: p.beds,
        bathrooms: p.baths,
        areaSqm: p.sqm,
        yearBuilt: p.year,
        lat: p.lat,
        lng: p.lng,
        provenance: "USER_SUBMITTED",
        confidence: 0.6,
        sourceNote: SAMPLE_PROPERTY_NOTE,
        isSample: true,
      },
    });
    propCount++;
  }

  // Repair: flag seeded homes an older seed wrote without the sample mark.
  const flaggedProps = await prisma.property.updateMany({
    where: {
      isSample: false,
      sourceNote: SAMPLE_PROPERTY_NOTE,
      titleEn: { in: SAMPLE_PROPERTIES.map((p) => p.titleEn) },
      verifiedAt: null,
    },
    data: { isSample: true },
  });

  // Repair: move seeded homes an earlier seed pinned in the wrong place — the
  // original seed (in the sea at Al Mouj, on the airport at Muscat Hills, in
  // empty desert at Hawana) or the first correction (still in the sea or the
  // marina at Al Mouj, on fairways at Muscat Hills, in the Qurum reserve, by
  // the Bausher motorway). Only a home still EXACTLY where one of those put
  // it is moved — the seed's own title and note, never verified, and that
  // position to the metre — so a position anyone has since edited is left
  // alone. Nothing is deleted; only `lat` and `lng` change.
  let movedProps = 0;
  for (const p of SAMPLE_PROPERTIES) {
    const earlier = previousSeedPositions(
      { lat: p.lat, lng: p.lng },
      { lat: p.r1Lat, lng: p.r1Lng },
      OLD_NEIGHBORHOOD_CENTRES[p.hood],
      { dLat: p.oldDLat, dLng: p.oldDLng },
    );
    for (const spot of earlier) {
      const moved = await prisma.property.updateMany({
        where: {
          titleEn: p.titleEn,
          sourceNote: SAMPLE_PROPERTY_NOTE,
          isSample: true,
          verifiedAt: null,
          ...atPositionWhere(spot),
        },
        data: { lat: p.lat, lng: p.lng },
      });
      movedProps += moved.count;
    }
  }

  // --- Sample listings & valuations (Phase 3) --------------------------------
  // Deterministic assignment over the seeded properties (sorted by titleEn):
  // 8 SALE + 6 RENT active, 2 pending review, 1 draft, 1 sold. Two properties
  // carry both a SALE and a RENT listing. Prices are scaled from the same
  // neighborhood baselines as the market stats so the numbers reconcile.
  // Everything is honestly labeled sample data — never VERIFIED/OFFICIAL_STAT.
  // Recorded as the sample listings' creator: the seeded administrator, or —
  // if its address was changed later, as GO-LIVE.md suggests — the first
  // administrator. Only ever an account that is already an administrator.
  const admin =
    (await prisma.user.findFirst({
      where: { email: SEED_ADMIN_EMAIL, role: "ADMIN" },
      select: { id: true },
    })) ??
    (await prisma.user.findFirst({
      where: { role: "ADMIN" },
      orderBy: { createdAt: "asc" },
      select: { id: true },
    }));
  // Only the seed's own sample homes — never attach sample listings or
  // valuations to a real property added through the app.
  const allProps = await prisma.property.findMany({
    where: { titleEn: { in: SAMPLE_PROPERTIES.map((p) => p.titleEn) } },
    orderBy: { titleEn: "asc" },
    include: { neighborhood: { select: { slug: true } } },
  });

  function baseline(p: (typeof allProps)[number]) {
    const hood = NEIGHBORHOODS.find((n) => n.slug === p.neighborhood.slug);
    return p.type === "VILLA" ? hood?.villa : hood?.apt;
  }
  function salePrice(p: (typeof allProps)[number]): number {
    const b = baseline(p);
    if (!b) return 50_000;
    const sqm = p.areaSqm ? Number(p.areaSqm) : b.sqm;
    return Math.round((b.price * (sqm / b.sqm)) / 500) * 500;
  }
  function rentPrice(p: (typeof allProps)[number]): number {
    const b = baseline(p);
    if (!b) return 300;
    const sqm = p.areaSqm ? Number(p.areaSqm) : b.sqm;
    return Math.round((b.rent * (sqm / b.sqm)) / 5) * 5;
  }

  type ListingSpec = {
    propIdx: number;
    listingType: "SALE" | "RENT";
    status: "ACTIVE" | "PENDING_REVIEW" | "DRAFT" | "SOLD";
  };
  const LISTING_SPECS: ListingSpec[] = [
    ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => ({
      propIdx: i, listingType: "SALE" as const, status: "ACTIVE" as const,
    })),
    ...[8, 9, 10, 11, 12].map((i) => ({
      propIdx: i, listingType: "RENT" as const, status: "ACTIVE" as const,
    })),
    { propIdx: 0, listingType: "RENT", status: "ACTIVE" }, // 6th active rent
    { propIdx: 13, listingType: "SALE", status: "PENDING_REVIEW" },
    { propIdx: 1, listingType: "RENT", status: "PENDING_REVIEW" },
    { propIdx: 14, listingType: "SALE", status: "DRAFT" },
    { propIdx: 15, listingType: "SALE", status: "SOLD" },
  ];

  const PUBLISHED = new Date(Date.UTC(2026, 4, 15)); // fixed for idempotency
  let listingCount = 0;
  if (admin) {
    for (const spec of LISTING_SPECS) {
      const prop = allProps[spec.propIdx];
      if (!prop) continue;
      const existing = await prisma.listing.findFirst({
        where: { propertyId: prop.id, listingType: spec.listingType },
        select: { id: true },
      });
      if (existing) continue;

      const isRent = spec.listingType === "RENT";
      await prisma.listing.create({
        data: {
          propertyId: prop.id,
          listingType: spec.listingType,
          price: isRent ? rentPrice(prop) : salePrice(prop),
          rentPeriod: isRent ? "MONTHLY" : null,
          status: spec.status,
          createdById: admin.id,
          provenance: "USER_SUBMITTED",
          confidence: 0.5,
          publishedAt:
            spec.status === "ACTIVE" || spec.status === "SOLD" ? PUBLISHED : null,
          expiresAt:
            spec.status === "SOLD" ? new Date(Date.UTC(2026, 5, 20)) : null,
          isSample: true,
        },
      });
      listingCount++;
    }
  }

  // Repair: a listing on an invented home is invented.
  const flaggedListings = await prisma.listing.updateMany({
    where: { isSample: false, property: { isSample: true } },
    data: { isSample: true },
  });

  // 6 valuations on alternating properties, so the MarketStat-fallback path
  // in propertyFinancials() stays exercised on the rest.
  let valuationCount = 0;
  for (const [i, propIdx] of [0, 2, 4, 6, 8, 10].entries()) {
    const prop = allProps[propIdx];
    if (!prop) continue;
    const method = i % 2 === 0 ? "COMPARABLE" : "AI_MODEL";
    const existing = await prisma.valuationEstimate.findFirst({
      where: { propertyId: prop.id, method },
      select: { id: true },
    });
    if (existing) continue;

    const mid = Math.round((salePrice(prop) * (0.97 + 0.01 * i)) / 100) * 100;
    await prisma.valuationEstimate.create({
      data: {
        propertyId: prop.id,
        method,
        valueLow: Math.round(mid * 0.92),
        valueMid: mid,
        valueHigh: Math.round(mid * 1.08),
        provenance: "AI_ESTIMATED",
        confidence: 0.3 + 0.03 * i,
        assumptions: SAMPLE_VALUATION_NOTE,
        isSample: true,
      },
    });
    valuationCount++;
  }

  // Repair: flag seeded valuations an older seed wrote without the sample mark.
  const flaggedValuations = await prisma.valuationEstimate.updateMany({
    where: { isSample: false, assumptions: SAMPLE_VALUATION_NOTE },
    data: { isSample: true },
  });

  // ---------- Phase 5: a sample agency, its login, a listing, an enquiry ----------
  // So the agency portal and the admin/agency inboxes are demoable out of the box.
  // The agency number is shown on listings for calls and WhatsApp, so it must
  // be a mobile (the agency sign-up form refuses landlines). An older seed
  // gave it a landline; fix that only if it is still exactly that number.
  const agencyExisted =
    (await prisma.agency.count({ where: { slug: "bay-estates" } })) > 0;
  const agency = await prisma.agency.upsert({
    where: { slug: "bay-estates" },
    update: {},
    create: {
      slug: "bay-estates",
      nameEn: "Bay Estates",
      nameAr: "عقارات الخليج",
      licenseNo: "OM-RE-2024-0142",
      email: "hello@bayestates.example",
      phone: SAMPLE_AGENCY_PHONE,
      isApproved: true,
      tier: "PREMIUM",
    },
  });
  const agencyPhoneFixed = await prisma.agency.updateMany({
    where: { slug: "bay-estates", phone: OLD_SAMPLE_AGENCY_PHONE },
    data: { phone: SAMPLE_AGENCY_PHONE },
  });

  // The sample agency login: local runs only (planSeedLogins never asks for
  // it on a live run), and never touching an existing account.
  if (plan.createAgencyLogin) {
    await prisma.user.create({
      data: {
        name: "Bay Estates Team",
        email: SEED_AGENCY_EMAIL,
        passwordHash: await bcrypt.hash(adminPassword as string, 10),
        role: "AGENCY",
        tier: "PREMIUM",
        agencyId: agency.id,
      },
    });
  }

  // Hand the agency one live SAMPLE listing so its portal isn't empty — only
  // once (a re-run must not hand over another), and never a real listing.
  const agencyHasListing =
    (await prisma.listing.count({ where: { agencyId: agency.id } })) > 0;
  const someActive = agencyHasListing
    ? await prisma.listing.findFirst({
        where: { agencyId: agency.id, isSample: true },
        orderBy: { createdAt: "asc" },
      })
    : await prisma.listing.findFirst({
        where: { status: "ACTIVE", agencyId: null, isSample: true },
        orderBy: { createdAt: "asc" },
      });
  let agencyListingHandedOver = false;
  let enquiryCreated = false;
  if (someActive) {
    if (someActive.agencyId !== agency.id) {
      await prisma.listing.update({
        where: { id: someActive.id },
        data: { agencyId: agency.id },
      });
      agencyListingHandedOver = true;
    }

    // A sample enquiry on that listing.
    const existingInquiry = await prisma.inquiry.findFirst({
      where: { listingId: someActive.id },
      select: { id: true },
    });
    if (!existingInquiry) {
      await prisma.inquiry.create({
        data: {
          listingId: someActive.id,
          name: "Sample Buyer",
          email: "buyer@example.com",
          phone: "+968 9000 0000",
          message:
            "Is this still available? I'd like to arrange a viewing this week.",
          status: "NEW",
        },
      });
      enquiryCreated = true;
    }
  }

  console.log(
    seedSummary({
      governorates: GOVERNORATES.length,
      cities: CITIES.length,
      neighborhoods: NEIGHBORHOODS.length,
      stats: statCount,
      properties: propCount,
      listings: listingCount,
      valuations: valuationCount,
      adminLoginCreated: plan.createAdmin,
      agencyCreated: !agencyExisted,
      agencyLoginCreated: plan.createAgencyLogin,
      agencyPhoneFixed: agencyPhoneFixed.count > 0,
      agencyListingHandedOver,
      enquiryCreated,
      reflagged: {
        stats: flaggedStats.count,
        properties: flaggedProps.count,
        listings: flaggedListings.count,
        valuations: flaggedValuations.count,
      },
      movedHomes: movedProps,
    }),
  );
  for (const note of plan.notes) console.log(note);
  console.log(SEED_PASSWORD_NOTE);
}

main()
  .catch((e) => {
    if (e instanceof SeedStop) {
      console.error(e.message);
    } else if (confirmedLocal) {
      console.error(e);
    } else {
      // Not confirmed local: only the error's type and code — a database
      // error's own text can quote the database address, password included.
      // Prisma's connection errors keep their code in `errorCode`.
      const type = e instanceof Error ? e.name : typeof e;
      const err = e as { code?: unknown; errorCode?: unknown } | null;
      const codes = [err?.code, err?.errorCode].filter(
        (c, i, all): c is string => typeof c === "string" && all.indexOf(c) === i,
      );
      if (addressLocal && type === "PrismaClientInitializationError") {
        // The address names this computer but the database didn't answer.
        // Prisma 6 often leaves `errorCode` empty here, so the error's text
        // is read (never printed) to pick the plain sentence.
        const text = e instanceof Error ? e.message : "";
        console.error(
          codes.includes("P1001") || /can't reach database server/i.test(text)
            ? "Seed failed: can't reach the database on this computer. Is Postgres running? (check with: pg_isready)"
            : codes.includes("P1003") || /database .* does not exist/i.test(text)
              ? "Seed failed: Postgres is running on this computer, but the database named in DATABASE_URL doesn't exist yet. Create it, then run `npx prisma migrate deploy`."
              : "Seed failed: couldn't connect to the database on this computer. Is Postgres running, and are the database name and user in DATABASE_URL right? (check with: pg_isready)",
        );
      }
      console.error(`Seed failed: ${type}${codes.length ? ` (${codes.join(", ")})` : ""}.`);
    }
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
