// Safety tests for `npm run test:login` (scripts/testLoginGuard.ts). Run with:
// npm test. Feeds the guard made-up addresses and confirms it refuses anything
// that is not a local, allowed, non-production database — and that a refusal
// never shows the password from the address. No database needed.
import { checkLocalTestDatabase, checkPasswordSetting, checkServerAddress } from "./testLoginGuard";

let failures = 0;

function expect(label: string, cond: boolean) {
  if (!cond) {
    console.error(`FAIL ${label}`);
    failures++;
  } else {
    console.log(`ok   ${label}`);
  }
}

const SECRET = "s3cretPw-DoNotShow";
const url = (host: string, db: string, extra = "") => `postgresql://app:${SECRET}@${host}:5432/${db}${extra}`;

function refuses(label: string, env: Record<string, string | undefined>, check: string) {
  const r = checkLocalTestDatabase(env);
  expect(`${label} is refused`, !r.ok);
  if (!r.ok) {
    expect(`${label}: names ${check}`, r.reason.includes(check));
    expect(`${label}: message hides the password`, !r.reason.includes(SECRET));
  }
}

// Refused.
refuses("a railway database name", { DATABASE_URL: url("localhost", "railway") }, "check 3");
refuses("a _uat database name", { DATABASE_URL: url("localhost", "opip_uat") }, "check 3");
refuses("an unlisted name", { DATABASE_URL: url("localhost", "postgres") }, "check 3");
refuses("the Railway internal host", { DATABASE_URL: url("postgres.railway.internal", "opip") }, "check 1");
refuses("a network host", { DATABASE_URL: url("10.0.0.5", "opip_dev") }, "check 1");
refuses("a host= override", { DATABASE_URL: url("localhost", "opip", "?host=/var/run/postgresql") }, "check 1");
refuses("a missing address", {}, "check 1");
// Ways of dressing up another computer as "localhost".
refuses("a lookalike host", { DATABASE_URL: "postgresql://u:p@localhost.evil.com:5432/opip" }, "check 1");
refuses("a second @ in the address", { DATABASE_URL: "postgresql://u:p@localhost@evil.com:5432/opip" }, "check 1");
refuses("a port before an @", { DATABASE_URL: "postgresql://u:p@localhost:5432@evil.com/opip" }, "check 1");
refuses("a trailing-dot host", { DATABASE_URL: "postgresql://u:p@localhost.:5432/opip" }, "check 1");
refuses("a percent-encoded host= override", { DATABASE_URL: "postgresql://u:p@localhost:5432/opip?%68ost=evil.com" }, "check 1");
refuses("an unparsable address", { DATABASE_URL: "not a url" }, "check 1");
{
  const r = checkLocalTestDatabase({ DATABASE_URL: "postgres://u:Pw9q/Zx7k@localhost/opip" });
  expect("a distinctive slashed password leaks no piece", !r.ok && !r.reason.includes("Pw9q") && !r.reason.includes("Zx7k"));
}
refuses("production mode in capitals", { DATABASE_URL: url("localhost", "opip"), NODE_ENV: " PRODUCTION " }, "check 2");
{
  // A password with an unescaped "/" spills into the parsed host and name.
  const r = checkLocalTestDatabase({ DATABASE_URL: "postgres://u:12/34@localhost/opip" });
  expect("a password with a slash is refused", !r.ok);
  if (!r.ok) {
    expect("  ...and its pieces are not shown", !r.reason.includes("34") && !r.reason.includes("12/"));
    expect("  ...the name shows as unreadable", r.reason.includes('"unreadable"'));
  }
}
refuses("production mode", { DATABASE_URL: url("localhost", "opip"), NODE_ENV: "production" }, "check 2");

// Allowed.
for (const [host, db] of [
  ["localhost", "opip"],
  ["127.0.0.1", "opip_dev"],
  ["[::1]", "opip_test"],
] as const) {
  const r = checkLocalTestDatabase({ DATABASE_URL: url(host, db), NODE_ENV: "development" });
  expect(`${host}/${db} is allowed`, r.ok && r.database === db);
}

// Check 4: what the server says about itself.
for (const addr of [null, "", "127.0.0.1", "::1", "127.0.0.1/32"]) {
  expect(`server address ${JSON.stringify(addr)} is accepted`, checkServerAddress(addr, "opip").ok);
}
for (const addr of ["10.1.2.3", "192.168.1.20"]) {
  const r = checkServerAddress(addr, "opip");
  expect(`server address ${addr} is refused`, !r.ok && r.reason.includes("check 4"));
}

// Password settings: missing or short stops, naming the setting not the value.
expect("missing password setting stops", checkPasswordSetting("TEST_LOGIN_PASSWORD", undefined)?.includes("TEST_LOGIN_PASSWORD") === true);
const short = checkPasswordSetting("TEST_ADMIN_PASSWORD", "short-pw");
expect("short password setting stops without showing it", !!short && !short.includes("short-pw"));
expect("long password setting passes", checkPasswordSetting("TEST_AGENCY_PASSWORD", "x".repeat(32)) === null);

if (failures) {
  console.error(`\n${failures} test-login guard check(s) failed`);
  process.exit(1);
}
console.log("\nall test-login guard checks passed");
