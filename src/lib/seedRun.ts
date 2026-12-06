// Pure helpers for prisma/seed.ts, kept here so they are unit-tested
// (seedPlaces.test.ts) without running the seed or touching a database.

export type Position = { lat: number; lng: number };

/** Two positions within this many degrees (about a metre) are the same spot. */
export const SAME_SPOT_DEGREES = 0.00001;

export function samePosition(a: Position, b: Position): boolean {
  return (
    Math.abs(a.lat - b.lat) <= SAME_SPOT_DEGREES &&
    Math.abs(a.lng - b.lng) <= SAME_SPOT_DEGREES
  );
}

/** The database filter for "still exactly at this spot" (to the metre). */
export function atPositionWhere(p: Position) {
  return {
    lat: { gte: p.lat - SAME_SPOT_DEGREES, lte: p.lat + SAME_SPOT_DEGREES },
    lng: { gte: p.lng - SAME_SPOT_DEGREES, lte: p.lng + SAME_SPOT_DEGREES },
  };
}

/**
 * Every spot an earlier version of the seed put this sample home, oldest first:
 * the original seed (its area's old centre plus the home's offsets) and the
 * first correction (`firstFix`). A spot equal to where the home belongs now is
 * left out, so the repair never "moves" a home onto itself. The seed moves a
 * home only when it still sits exactly on one of these spots.
 */
export function previousSeedPositions(
  now: Position,
  firstFix: Position,
  oldCentre: Position | undefined,
  oldOffset: { dLat: number; dLng: number },
): Position[] {
  const out: Position[] = [];
  if (oldCentre) {
    out.push({ lat: oldCentre.lat + oldOffset.dLat, lng: oldCentre.lng + oldOffset.dLng });
  }
  out.push(firstFix);
  return out.filter(
    (p, i) => !samePosition(p, now) && out.findIndex((q) => samePosition(p, q)) === i,
  );
}

export type SeedRunCounts = {
  governorates: number;
  cities: number;
  neighborhoods: number;
  stats: number;
  properties: number;
  listings: number;
  valuations: number;
  agencyCreated: boolean;
  agencyLoginCreated: boolean;
  agencyPhoneFixed: boolean;
  agencyListingHandedOver: boolean;
  enquiryCreated: boolean;
  reflagged: { stats: number; properties: number; listings: number; valuations: number };
  movedHomes: number;
};

/**
 * The seed's closing message: what this run actually changed, nothing more.
 * (It used to always say "+1 sample agency, +1 sample enquiry", even on a
 * re-run that added nothing.)
 */
export function seedSummary(c: SeedRunCounts): string {
  const added: string[] = [];
  const plus = (n: number, what: string) => {
    if (n > 0) added.push(`+${n} ${what}`);
  };
  plus(c.stats, "market stats");
  plus(c.properties, "sample homes");
  plus(c.listings, "sample listings");
  plus(c.valuations, "sample valuations");
  if (c.agencyCreated) added.push("+1 sample agency (Bay Estates)");
  if (c.agencyLoginCreated) added.push("+1 sample agency login (agency@example.com)");
  if (c.agencyListingHandedOver) added.push("1 sample listing handed to the sample agency");
  if (c.enquiryCreated) added.push("+1 sample enquiry");

  const repaired: string[] = [];
  const fix = (n: number, what: string) => {
    if (n > 0) repaired.push(`${n} ${what}`);
  };
  fix(c.reflagged.stats, "stats re-flagged as sample");
  fix(c.reflagged.properties, "homes re-flagged as sample");
  fix(c.reflagged.listings, "listings re-flagged as sample");
  fix(c.reflagged.valuations, "valuations re-flagged as sample");
  fix(c.movedHomes, "sample homes moved to their correct location");
  if (c.agencyPhoneFixed) repaired.push("sample agency phone changed to a mobile number");

  const places = `${c.governorates} governorates, ${c.cities} cities, ${c.neighborhoods} neighbourhoods (up to date)`;
  return [
    `Done. ${places}.`,
    added.length ? `Added: ${added.join(", ")}.` : "Added: nothing new — everything was already there.",
    repaired.length ? `Repaired: ${repaired.join(", ")}.` : "Repaired: nothing needed.",
  ].join("\n");
}
