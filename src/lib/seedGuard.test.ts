// Live-site guard for `npm run db:seed` (checkSeedRun / planSeedLogins /
// checkSeedPassword in src/lib/seedRun.ts). Feeds the guard made-up settings
// — local, live without confirmation, live with it, production mode on a local
// address, a Railway variable, a wrong confirmation value, disguised "local"
// addresses — and checks each answer, and that no refusal ever shows the
// database password or the seed password. No database needed.
// Run with: npm test
import {
  checkSeedPassword,
  checkSeedRun,
  planSeedLogins,
  RAILWAY_MARKERS,
  SEED_LIVE_CONFIRM_VALUE,
  SEED_PASSWORD_NOTE,
  type SeedAccounts,
} from "./seedRun";

let failures = 0;
function expect(label: string, cond: boolean) {
  if (!cond) {
    console.error(`FAIL ${label}`);
    failures++;
  } else {
    console.log(`ok   ${label}`);
  }
}

const DB_PASSWORD = "Db-s3cret-DoNotShow";
const SEED_PASSWORD = "Seed-pw-NeverPrint-42";
const url = (host: string, db = "opip") => `postgresql://app:${DB_PASSWORD}@${host}:5432/${db}`;
const CONFIRM = { SEED_LIVE_CONFIRM: SEED_LIVE_CONFIRM_VALUE };

/** A refusal: stops, and shows neither password nor any 4-letter piece of
 *  the database password. */
function stops(label: string, env: Record<string, string | undefined>, server?: unknown) {
  const r = checkSeedRun({ SEED_ADMIN_PASSWORD: SEED_PASSWORD, ...env }, server);
  expect(`${label}: stops`, !r.ok);
  if (!r.ok) {
    expect(`${label}: no database password in the message`, !r.message.includes(DB_PASSWORD));
    expect(`${label}: no seed password in the message`, !r.message.includes(SEED_PASSWORD));
    expect(`${label}: says nothing was written`, r.message.includes("nothing was written"));
    expect(`${label}: says what to set`, r.message.includes(`SEED_LIVE_CONFIRM=${SEED_LIVE_CONFIRM_VALUE}`));
  }
  return r;
}
function goes(label: string, env: Record<string, string | undefined>, live: boolean, server?: unknown) {
  const r = checkSeedRun(env, server);
  expect(`${label}: goes ahead as ${live ? "live" : "local"}`, r.ok && r.live === live);
}

// --- Local: exactly as before, nothing new to set -------------------------
goes("localhost", { DATABASE_URL: url("localhost") }, false);
goes("127.0.0.1", { DATABASE_URL: url("127.0.0.1") }, false);
goes("IPv6 ::1", { DATABASE_URL: url("[::1]") }, false);
goes("Mac username, no password", { DATABASE_URL: "postgresql://someone@localhost:5432/opip" }, false);
goes("development mode", { DATABASE_URL: url("localhost"), NODE_ENV: "development" }, false);
goes("test mode", { DATABASE_URL: url("localhost", "opip_test"), NODE_ENV: "test" }, false);
goes("server says socket", { DATABASE_URL: url("localhost") }, false, null);
goes("server says loopback", { DATABASE_URL: url("localhost") }, false, "127.0.0.1/32");
goes("server says IPv6 loopback", { DATABASE_URL: url("localhost") }, false, "::1/128");
// The command-line tool's own login key on this Mac is not a "live" sign.
goes("a Railway login token alone", { DATABASE_URL: url("localhost"), RAILWAY_TOKEN: "x", RAILWAY_API_TOKEN: "y" }, false);

// --- Live without confirmation: stops, names host and name -----------------
{
  const r = stops("Railway database, no confirmation", { DATABASE_URL: url("postgres.railway.internal", "railway") });
  if (!r.ok) {
    expect("  ...names the host", r.message.includes('host "postgres.railway.internal"'));
    expect("  ...names the database", r.message.includes('database "railway"'));
  }
}
stops("public proxy address", { DATABASE_URL: url("roundhouse.proxy.rlwy.net") });
{
  const r = stops("production mode on a local address", { DATABASE_URL: url("localhost"), NODE_ENV: "production" });
  if (!r.ok) expect("  ...gives production as the reason", r.message.includes('NODE_ENV is "production"'));
}
stops("production mode in capitals", { DATABASE_URL: url("localhost"), NODE_ENV: " Production " });
for (const name of RAILWAY_MARKERS) {
  const r = stops(`Railway variable ${name} on a local address`, { DATABASE_URL: url("localhost"), [name]: "abc" });
  if (!r.ok) expect(`  ...names ${name}`, r.message.includes(name));
}
{
  const r = stops("server reports a network address", { DATABASE_URL: url("localhost") }, "10.0.4.7");
  if (!r.ok) expect("  ...says the server is not this computer", r.message.includes("server reports"));
}

// --- Disguised "local" addresses count as live ------------------------------
stops("lookalike host localhost.evil.com", { DATABASE_URL: url("localhost.evil.com") });
stops("lookalike host 127.0.0.1.nip.io", { DATABASE_URL: url("127.0.0.1.nip.io") });
stops("localhost as the user name", { DATABASE_URL: `postgresql://localhost:${DB_PASSWORD}@db.example.com:5432/opip` });
stops("localhost:5432 as user:password", { DATABASE_URL: "postgresql://localhost:5432@db.example.com/opip" });
stops("a second @", { DATABASE_URL: `postgresql://u:${DB_PASSWORD}@localhost@evil.com:5432/opip` });
stops("a trailing-dot host", { DATABASE_URL: url("localhost.") });
stops("a host= override", { DATABASE_URL: `${url("localhost")}?host=db.example.com` });
stops("a percent-encoded host= override", { DATABASE_URL: `${url("localhost")}?%68ost=evil.com` });
stops("a hostaddr= override", { DATABASE_URL: `${url("localhost")}?hostaddr=10.0.0.5` });
stops("an IPv6 network address", { DATABASE_URL: url("[2001:db8::1]") });
stops("an IPv4-mapped IPv6 address", { DATABASE_URL: url("[::ffff:10.0.0.5]") });
stops("another 127.x address written oddly", { DATABASE_URL: url("0x7f.1") });
stops("a different scheme", { DATABASE_URL: `mysql://u:${DB_PASSWORD}@localhost/opip` });
stops("an unparseable address", { DATABASE_URL: `not a url ${DB_PASSWORD}` });
stops("a missing address", {});
{
  // A password with an unescaped "/" or "?" spills into the parsed parts.
  for (const raw of [
    "postgres://u:Pw9q/Zx7k@db.example.com/opip",
    "postgres://u:1234/5678@db.example.com/opip",
    "postgres://Qw7xLongSecret@db.example.com/Qw7xLongSecret",
    "postgres://u:Ab12Cd34@Ab12Cd34.example.com/opip",
  ]) {
    const r = checkSeedRun({ DATABASE_URL: raw });
    const pieces = raw.match(/[A-Za-z0-9]{4,}/g)!.filter((p) => !/^(postgres|example|opip|com)$/.test(p) && !p.startsWith("db"));
    const leaked = !r.ok ? pieces.filter((p) => r.message.includes(p)) : ["went ahead"];
    expect(`a garbled address leaks no piece of its password (${leaked.join(",") || "none"})`, leaked.length === 0);
  }
}

{
  const r = stops("a password cut short by a slash", { DATABASE_URL: "postgres://u:1234/5678@localhost/opip" });
  if (!r.ok) expect("  ...shows host and name as unreadable", r.message.includes('database "unreadable" on host "unreadable"'));
}

// --- Confirmation ----------------------------------------------------------
goes("live with the confirmation", { DATABASE_URL: url("postgres.railway.internal"), ...CONFIRM }, true);
goes("production mode with the confirmation", { DATABASE_URL: url("localhost"), NODE_ENV: "production", ...CONFIRM }, true);
goes("Railway variable with the confirmation", { DATABASE_URL: url("localhost"), RAILWAY_PROJECT_ID: "p", ...CONFIRM }, true);
goes("confirmation with stray spaces", { DATABASE_URL: url("db.example.com"), SEED_LIVE_CONFIRM: ` ${SEED_LIVE_CONFIRM_VALUE} ` }, true);
goes("confirmation on a local run changes nothing", { DATABASE_URL: url("localhost"), ...CONFIRM }, false);
{
  const wrong = "yes-please-Wr0ngValue";
  const r = stops("a wrong confirmation value", { DATABASE_URL: url("db.example.com"), SEED_LIVE_CONFIRM: wrong });
  if (!r.ok) {
    expect("  ...says the value is wrong", r.message.includes("not to the expected value"));
    expect("  ...does not repeat the wrong value", !r.message.includes(wrong));
  }
  stops("confirmation in capitals", { DATABASE_URL: url("db.example.com"), SEED_LIVE_CONFIRM: "FIRST-TIME-SETUP" });
  stops("the seed password pasted as the confirmation", { DATABASE_URL: url("db.example.com"), SEED_LIVE_CONFIRM: SEED_PASSWORD });
}

// --- Which logins a run may create ----------------------------------------
const empty: SeedAccounts = { adminEmailRole: null, anyAdminExists: false, agencyLoginExists: false };
{
  const p = planSeedLogins(false, empty);
  expect("local, empty: creates admin and agency login", p.ok && p.createAdmin && p.createAgencyLogin);
}
{
  const p = planSeedLogins(false, { adminEmailRole: "ADMIN", anyAdminExists: true, agencyLoginExists: true });
  expect("local, second run: creates nothing", p.ok && !p.createAdmin && !p.createAgencyLogin);
}
{
  const p = planSeedLogins(false, { adminEmailRole: null, anyAdminExists: true, agencyLoginExists: false });
  expect("local, other admin only: creates the seed admin as before", p.ok && p.createAdmin && p.createAgencyLogin);
}
for (const live of [false, true]) {
  for (const role of ["USER", "AGENCY"] as const) {
    const p = planSeedLogins(live, { adminEmailRole: role, anyAdminExists: live, agencyLoginExists: false });
    expect(`${live ? "live" : "local"}: an existing ${role} at the admin address stops the run (never promoted)`, !p.ok);
    if (!p.ok) {
      expect("  ...and says nothing was written", p.message.includes("nothing was written"));
      expect("  ...and says honestly it needs a by-hand database fix", p.message.includes("by-hand change in the database"));
    }
  }
}
{
  const p = planSeedLogins(true, empty);
  expect("live, empty: creates the admin only — no sample agency login", p.ok && p.createAdmin && !p.createAgencyLogin);
  expect("  ...and says the agency login was left out", p.ok && p.notes.join(" ").includes("No sample agency login"));
}
{
  const p = planSeedLogins(true, { adminEmailRole: null, anyAdminExists: true, agencyLoginExists: false });
  expect("live, admin renamed: creates no login", p.ok && !p.createAdmin && !p.createAgencyLogin);
  expect("  ...and says so", p.ok && p.notes.join(" ").includes("no login was created"));
}
{
  const p = planSeedLogins(true, { adminEmailRole: "ADMIN", anyAdminExists: true, agencyLoginExists: true });
  expect("live, second run: creates no login", p.ok && !p.createAdmin && !p.createAgencyLogin);
}

// --- The seed password ------------------------------------------------------
expect("missing seed password stops", checkSeedPassword(undefined) !== null);
expect("placeholder seed password stops", checkSeedPassword("change-me") !== null);
{
  const short = checkSeedPassword("Short-pw-11");
  expect("an 11-character seed password stops without showing it", !!short && !short.includes("Short-pw-11"));
}
expect("a 12-character seed password passes", checkSeedPassword("x".repeat(12)) === null);
expect(
  "closing note says re-seeding does not change a password",
  /never changes an existing account's password/.test(SEED_PASSWORD_NOTE) && !SEED_PASSWORD_NOTE.includes("\n"),
);

if (failures) {
  console.error(`\n${failures} seed guard check(s) failed`);
  process.exit(1);
}
console.log("\nall seed guard checks passed");
