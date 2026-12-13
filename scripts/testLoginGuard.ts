// Safety guard for `npm run test:login`. That command writes test logins with
// known passwords, so it must only ever touch a database on this machine.
// Pure and free of side effects (no .env loading, no database) so
// scripts/testLoginGuard.test.ts can check it directly. Shape copied from
// InvestIQ's tests/e2e/local-db-guard.ts.
//
// A refusal names the database and the check that failed. It never shows the
// address itself, so the password part of DATABASE_URL can't leak.

const LOCAL_DB_HOSTS = new Set(["localhost", "127.0.0.1", "::1", "[::1]"]);

/** What the server may answer to `SELECT inet_server_addr()` for a local
 *  database: nothing (a socket connection), or the loopback address. */
const LOCAL_SERVER_ADDRS = new Set(["", "127.0.0.1", "::1"]);

export type GuardResult =
  | { ok: true; host: string; database: string }
  | { ok: false; reason: string };

/** The database name is printed only when it is plainly a name. A password
 *  with an unescaped "/" or "@" can end up inside the parsed name, so anything
 *  else is shown as "unreadable". */
function safeName(database: string): string {
  return /^[A-Za-z0-9_-]+$/.test(database) ? database : "unreadable";
}

function refuse(database: string, check: string, why: string): GuardResult {
  return {
    ok: false,
    reason: `Test login refused (database "${safeName(database)}"), ${check}: ${why}`,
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
  let url: URL | null = null;
  try {
    url = new URL(env.DATABASE_URL ?? "");
  } catch {
    url = null;
  }
  let database = "";
  if (url) {
    try {
      database = decodeURIComponent(url.pathname.replace(/^\//, ""));
    } catch {
      database = "";
    }
  }

  if ((env.NODE_ENV ?? "").trim().toLowerCase() === "production") {
    return refuse(database, "check 2 (not production)", 'NODE_ENV is "production". Test logins are only made locally.');
  }

  // Check 1 — address on this Mac.
  if (!url || !/^postgres(ql)?:$/.test(url.protocol)) {
    return refuse(database, "check 1 (address on this Mac)", "DATABASE_URL is missing or not a postgres address.");
  }
  if (url.searchParams.has("host") || url.searchParams.has("hostaddr")) {
    return refuse(
      database,
      "check 1 (address on this Mac)",
      "DATABASE_URL overrides the host in its settings, so where it connects can't be confirmed.",
    );
  }
  const host = url.hostname;
  if (!LOCAL_DB_HOSTS.has(host)) {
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
  const addr = raw == null ? "" : String(raw).trim().replace(/\/(32|128)$/, "");
  if (LOCAL_SERVER_ADDRS.has(addr)) return { ok: true, host: addr, database };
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
