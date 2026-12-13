// Safety guard for `npm run test:login`. That command writes test logins with
// known passwords, so it must only ever touch a database on this machine.
// Pure and free of side effects (no .env loading, no database) so
// scripts/testLoginGuard.test.ts can check it directly. Shape copied from
// InvestIQ's tests/e2e/local-db-guard.ts. The "is this address on this
// computer" rule itself is shared with the seed: src/lib/localDatabase.ts.
//
// A refusal names the database and the check that failed. It never shows the
// address itself, so the password part of DATABASE_URL can't leak.
import {
  inspectDatabaseAddress,
  isProductionMode,
  printableName,
  serverAddressIsLocal,
} from "../src/lib/localDatabase";

export type GuardResult =
  | { ok: true; host: string; database: string }
  | { ok: false; reason: string };

function refuse(database: string, check: string, why: string): GuardResult {
  return {
    ok: false,
    reason: `Test login refused (database "${printableName(database)}"), ${check}: ${why}`,
  };
}

/** Oman Property: exactly `opip`, or ends in `_dev` / `_test`. `_uat` and
 *  `railway` never pass. */
export function isAllowedDatabaseName(name: string): boolean {
  if (name.endsWith("_uat") || name === "railway") return false;
  return name === "opip" || name.endsWith("_dev") || name.endsWith("_test");
}

/**
 * Checks 1–3: the address points at this Mac, we're not in production, and
 * the database name is one this command may write to. Reads only what it is
 * given.
 */
export function checkLocalTestDatabase(env: Record<string, string | undefined>): GuardResult {
  const address = inspectDatabaseAddress(env.DATABASE_URL);
  const { database, host } = address;

  if (isProductionMode(env.NODE_ENV)) {
    return refuse(database, "check 2 (not production)", 'NODE_ENV is "production". Test logins are only made locally.');
  }

  // Check 1 — address on this Mac.
  if (!address.readable) {
    return refuse(database, "check 1 (address on this Mac)", "DATABASE_URL is missing or not a postgres address.");
  }
  if (address.hostOverride) {
    return refuse(
      database,
      "check 1 (address on this Mac)",
      "DATABASE_URL overrides the host in its settings, so where it connects can't be confirmed.",
    );
  }
  if (!address.local) {
    return refuse(
      database,
      "check 1 (address on this Mac)",
      // The host itself is not printed: in a garbled address it can hold part
      // of the password.
      "the database host is not localhost, 127.0.0.1 or ::1.",
    );
  }

  // Check 3 — allowed database name.
  if (!isAllowedDatabaseName(database)) {
    return refuse(
      database,
      "check 3 (allowed database name)",
      'only "opip" or a name ending in "_dev" or "_test" is allowed.',
    );
  }

  return { ok: true, host, database };
}

/**
 * Check 4: the database server itself says it is local. Takes the raw value
 * of `SELECT inet_server_addr()` — null/empty (socket) or loopback passes;
 * anything else (e.g. a live database tunnelled to a port here) is refused.
 */
export function checkServerAddress(raw: unknown, database: string): GuardResult {
  const { local, addr } = serverAddressIsLocal(raw);
  if (local) return { ok: true, host: addr, database };
  return refuse(
    database,
    "check 4 (server confirms it is local)",
    `the database server reports address "${addr}", not this Mac.`,
  );
}

/** A password setting must be present and at least 12 characters. The
 *  message names the setting, never its value. */
export function checkPasswordSetting(name: string, value: string | undefined): string | null {
  if (!value) return `${name} is not set. Add a long random value for it to .env, then run this again.`;
  if (value.length < 12) return `${name} is shorter than 12 characters. Use a longer random value in .env.`;
  return null;
}
