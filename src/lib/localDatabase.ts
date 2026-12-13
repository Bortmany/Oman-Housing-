// "Is this database on this computer?" — the one answer shared by
// `npm run test:login` (scripts/testLoginGuard.ts) and `npm run db:seed`
// (src/lib/seedRun.ts). Pure: reads only what it is given, never connects.
//
// The rule is deliberately narrow: only an address that can be read cleanly
// AND names localhost, 127.0.0.1 or ::1 AND does not redirect the connection
// in its settings counts as this computer. Anything else — another machine,
// a lookalike name (`localhost.evil.com`, `127.0.0.1.nip.io`), an extra "@"
// (`localhost@evil.com`), a trailing dot, a "host=" setting, an address that
// can't be read at all — is treated as NOT this computer.
//
// Nothing here ever returns the address itself, so the password inside it
// can't leak into a message.

/** Host names (as the address parser writes them) that mean this computer. */
export const LOCAL_DB_HOSTS = new Set(["localhost", "127.0.0.1", "::1", "[::1]"]);

/** What the server may answer to `SELECT inet_server_addr()` for a local
 *  database: nothing (a socket connection), or the loopback address. */
const LOCAL_SERVER_ADDRS = new Set(["", "127.0.0.1", "::1"]);

export type DatabaseAddress = {
  /** A postgres address that could be read. */
  readable: boolean;
  /** The database name as parsed ("" when unreadable). Not safe to print as
   *  is — use `printableName`. */
  database: string;
  /** The host as parsed ("" when unreadable). Not safe to print as is. */
  host: string;
  /** The address carries a `host=` / `hostaddr=` setting that overrides
   *  where it connects. */
  hostOverride: boolean;
  /** The address has an "@" but no user name or password was read from it:
   *  a password with an unescaped "/", "?" or "#" cut it short, so the
   *  parsed host and name are pieces of something else. Never printed. */
  garbled: boolean;
  /** Confidently this computer (all of the above check out). */
  local: boolean;
  /** The user name and password inside the address, kept only so the
   *  printable helpers can refuse anything that overlaps them. */
  credentials: string[];
};

export function inspectDatabaseAddress(raw: string | undefined): DatabaseAddress {
  let url: URL | null = null;
  try {
    url = new URL(raw ?? "");
  } catch {
    url = null;
  }
  if (!url || !/^postgres(ql)?:$/.test(url.protocol)) {
    return {
      readable: false,
      database: "",
      host: "",
      hostOverride: false,
      garbled: false,
      local: false,
      credentials: [],
    };
  }
  let database = "";
  const credentials: string[] = [];
  try {
    database = decodeURIComponent(url.pathname.replace(/^\//, ""));
    if (url.username) credentials.push(decodeURIComponent(url.username));
    if (url.password) credentials.push(decodeURIComponent(url.password));
  } catch {
    database = "";
  }
  // `searchParams` decodes names, so `?%68ost=` is caught as `host` too.
  const hostOverride = url.searchParams.has("host") || url.searchParams.has("hostaddr");
  const host = url.hostname;
  const garbled = (raw ?? "").includes("@") && !url.username && !url.password;
  return {
    readable: true,
    database,
    host,
    hostOverride,
    garbled,
    local: !hostOverride && !garbled && LOCAL_DB_HOSTS.has(host),
    credentials,
  };
}

/** True when `value` is part of the user name or password, or shares any
 *  4-character run with one, so a garbled address can't push a piece of
 *  either into a message. */
function overlapsCredentials(value: string, credentials: string[]): boolean {
  for (const secret of credentials) {
    if (!secret) continue;
    if (secret.includes(value)) return true;
    if (secret.length < 4) continue;
    for (let i = 0; i + 4 <= secret.length; i++) {
      if (value.includes(secret.slice(i, i + 4))) return true;
    }
  }
  return false;
}

/** The database name, only when it is plainly a name. A password with an
 *  unescaped "/" or "@" can end up inside the parsed name, so anything else
 *  is shown as "unreadable". */
export function printableName(database: string, credentials: string[] = []): string {
  if (!/^[A-Za-z0-9_-]+$/.test(database)) return "unreadable";
  return overlapsCredentials(database, credentials) ? "unreadable" : database;
}

/** The host, only when it is plainly a host name or address and shares
 *  nothing with the user name or password; otherwise "unreadable". */
export function printableHost(host: string, credentials: string[] = []): string {
  const plain = /^[A-Za-z0-9.-]{1,253}$/.test(host) || /^\[[0-9A-Fa-f:.]{2,45}\]$/.test(host);
  if (!plain) return "unreadable";
  return overlapsCredentials(host, credentials) ? "unreadable" : host;
}

/**
 * What the database server says about itself (`SELECT inet_server_addr()`):
 * null/empty (a socket connection) or loopback means this computer. Anything
 * else — e.g. a live database tunnelled to a port here — does not.
 */
export function serverAddressIsLocal(raw: unknown): { local: boolean; addr: string } {
  const addr = raw == null ? "" : String(raw).trim().replace(/\/(32|128)$/, "");
  return { local: LOCAL_SERVER_ADDRS.has(addr), addr };
}

/** NODE_ENV is "production", however it is written. */
export function isProductionMode(nodeEnv: string | undefined): boolean {
  return (nodeEnv ?? "").trim().toLowerCase() === "production";
}
