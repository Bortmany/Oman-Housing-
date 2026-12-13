// Pure helpers for prisma/seed.ts, kept here so they are unit-tested
// (seedPlaces.test.ts, seedGuard.test.ts) without running the seed or
// touching a database.

import {
  inspectDatabaseAddress,
  isProductionMode,
  printableHost,
  printableName,
  serverAddressIsLocal,
} from "./localDatabase";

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
  /** Optional so older callers (tests) keep compiling; false when absent. */
  adminLoginCreated?: boolean;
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
  if (c.adminLoginCreated) added.push("+1 administrator login (admin@example.com)");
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

// ---------------------------------------------------------------------------
// Live-site guard for `npm run db:seed` (tested in seedGuard.test.ts).
//
// The seed is the only way the live site gets its first administrator, so a
// live run is allowed — but only with a deliberate yes. A run is LIVE when:
//   - the database address is not confidently this computer (the shared rule
//     in localDatabase.ts: anything unreadable or disguised counts as live), or
//   - NODE_ENV is "production", or
//   - a Railway variable is present (Railway sets these on its servers, and
//     `railway run` / `railway shell` copy them to a hand-run command), or
//   - the database server itself reports a non-loopback address (a live
//     database tunnelled to a port on this computer).
// Local and test runs behave exactly as before, with nothing new to set.
// Messages never contain the address, its password, or the seed password.
// ---------------------------------------------------------------------------

/** The one value of SEED_LIVE_CONFIRM that allows a live run. */
export const SEED_LIVE_CONFIRM_VALUE = "first-time-setup";

/** The seed's built-in logins. */
export const SEED_ADMIN_EMAIL = "admin@example.com";
export const SEED_AGENCY_EMAIL = "agency@example.com";

/**
 * Railway's own variables (docs.railway.com/reference/variables, "Railway-
 * provided variables"; `railway run` and `railway shell` inject the service's
 * deployment variables, which include them; `railway shell` also sets
 * IN_RAILWAY_SHELL). RAILWAY_ENVIRONMENT is the older name, kept in case it
 * is still set. Deliberately NOT included: RAILWAY_TOKEN / RAILWAY_API_TOKEN,
 * the command-line tool's own login keys, which can sit in a shell on this
 * computer without meaning anything about the database.
 */
export const RAILWAY_MARKERS = [
  "RAILWAY_ENVIRONMENT",
  "RAILWAY_ENVIRONMENT_ID",
  "RAILWAY_ENVIRONMENT_NAME",
  "RAILWAY_PROJECT_ID",
  "RAILWAY_PROJECT_NAME",
  "RAILWAY_SERVICE_ID",
  "RAILWAY_SERVICE_NAME",
  "RAILWAY_DEPLOYMENT_ID",
  "RAILWAY_REPLICA_ID",
  "RAILWAY_PRIVATE_DOMAIN",
  "RAILWAY_PUBLIC_DOMAIN",
  "IN_RAILWAY_SHELL",
] as const;

export type SeedRunCheck =
  | { ok: true; live: boolean; reasons: string[] }
  | { ok: false; message: string };

/**
 * Should this seed run go ahead? Reads only what it is given. Call it once
 * before connecting (no `serverAddress`), and — when that says local — again
 * with the answer to `SELECT inet_server_addr()`.
 */
export function checkSeedRun(
  env: Record<string, string | undefined>,
  serverAddress?: unknown,
): SeedRunCheck {
  const address = inspectDatabaseAddress(env.DATABASE_URL);
  const reasons: string[] = [];
  if (!address.readable) {
    reasons.push("the database address is missing or can't be read, so it can't be confirmed as this computer");
  } else if (address.hostOverride) {
    reasons.push("the database address overrides its host in its settings, so it can't be confirmed as this computer");
  } else if (!address.local) {
    reasons.push("the database is not on this computer (not localhost, 127.0.0.1 or ::1)");
  }
  if (isProductionMode(env.NODE_ENV)) reasons.push('NODE_ENV is "production"');
  const railway = RAILWAY_MARKERS.filter((name) => (env[name] ?? "").trim() !== "");
  if (railway.length) reasons.push(`a Railway setting is present (${railway.join(", ")})`);
  if (serverAddress !== undefined && !serverAddressIsLocal(serverAddress).local) {
    reasons.push("the database server reports an address that is not this computer");
  }

  if (reasons.length === 0) return { ok: true, live: false, reasons };

  const confirm = env.SEED_LIVE_CONFIRM;
  if ((confirm ?? "").trim() === SEED_LIVE_CONFIRM_VALUE) {
    return { ok: true, live: true, reasons };
  }

  const readable = address.readable && !address.garbled;
  const host = readable ? printableHost(address.host, address.credentials) : "unreadable";
  const name = readable ? printableName(address.database, address.credentials) : "unreadable";
  // Never echo a wrong value: it might be something pasted by mistake.
  const wrongValue =
    confirm !== undefined && confirm.trim() !== ""
      ? "SEED_LIVE_CONFIRM is set, but not to the expected value. "
      : "";
  return {
    ok: false,
    message: [
      `Seed stopped — nothing was written. This looks like the LIVE site (database "${name}" on host "${host}").`,
      `Why: ${reasons.join("; ")}.`,
      `${wrongValue}If this is the one-time first setup of the live site, set SEED_LIVE_CONFIRM=${SEED_LIVE_CONFIRM_VALUE} for this one run, then delete it straight afterwards (see GO-LIVE.md).`,
    ].join("\n"),
  };
}

export type SeedAccounts = {
  /** Role of the existing admin@example.com account, or null if none. */
  adminEmailRole: "USER" | "AGENCY" | "ADMIN" | null;
  /** Any administrator at all exists (under any address). */
  anyAdminExists: boolean;
  /** An account at agency@example.com exists. */
  agencyLoginExists: boolean;
};

export type SeedLoginPlan =
  | {
      ok: true;
      createAdmin: boolean;
      createAgencyLogin: boolean;
      /** Plain-English lines for the closing message. */
      notes: string[];
    }
  | { ok: false; message: string };

/**
 * Which logins this run may create. Never gives administrator rights to an
 * existing account; on a live run, creates nothing once any administrator
 * exists and never creates the sample agency login.
 */
export function planSeedLogins(live: boolean, accounts: SeedAccounts): SeedLoginPlan {
  // Anywhere, not only live: sign-up does not confirm addresses, so anyone
  // could have registered admin@example.com first.
  if (accounts.adminEmailRole !== null && accounts.adminEmailRole !== "ADMIN") {
    return {
      ok: false,
      message: [
        `Seed stopped — nothing was written. An account already uses ${SEED_ADMIN_EMAIL} but is not an administrator.`,
        "The seed never gives administrator rights to an existing account (someone may have signed up with that address).",
        "Fixing this needs a by-hand change in the database (ask a developer): find out who made that account, delete it or change its email address, then run the seed again. Nothing on the site's own screens can do it without an administrator.",
      ].join("\n"),
    };
  }

  if (live) {
    if (accounts.anyAdminExists) {
      return {
        ok: true,
        createAdmin: false,
        createAgencyLogin: false,
        notes: [
          "Logins: an administrator already exists on this live database, so no login was created or changed.",
        ],
      };
    }
    return {
      ok: true,
      createAdmin: true,
      createAgencyLogin: false,
      notes: [
        `Logins: created the administrator ${SEED_ADMIN_EMAIL}. No sample agency login on the live site (the sample agency itself still shows, marked as sample data).`,
      ],
    };
  }

  return {
    ok: true,
    createAdmin: accounts.adminEmailRole === null,
    createAgencyLogin: !accounts.agencyLoginExists,
    notes: [],
  };
}

/** The seed password must be present, not the placeholder, and 12+
 *  characters. The message names the setting, never its value. */
export function checkSeedPassword(value: string | undefined): string | null {
  if (!value || value === "change-me" || value.length < 12) {
    return (
      'SEED_ADMIN_PASSWORD is missing, still the "change-me" placeholder, or shorter than 12 characters. ' +
      "Set a strong password (at least 12 characters) in your settings before seeding — " +
      "it protects the logins the seed creates."
    );
  }
  return null;
}

/** Always the last line of the closing message. */
export const SEED_PASSWORD_NOTE =
  "Note: re-running the seed never changes an existing account's password — changing SEED_ADMIN_PASSWORD later does not update it.";
