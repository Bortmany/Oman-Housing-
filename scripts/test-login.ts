// `npm run test:login` — creates or refreshes three local test logins:
//   tester@opip.test         member  (TEST_LOGIN_PASSWORD)
//   admin-tester@opip.test   admin   (TEST_ADMIN_PASSWORD)
//   agency-tester@opip.test  agency  (TEST_AGENCY_PASSWORD), linked to the
//                            seed's sample agency `bay-estates`
// Safe to run again: it only updates these three accounts, re-hashing a
// password only when the one in .env no longer matches. It never touches the
// seed's admin@example.com / agency@example.com, and never resets anything.
//
// Uses only the Prisma client and bcryptjs (strength 10, as prisma/seed.ts
// does): much of src/ is "server only" and can't be loaded from a script.
import { existsSync } from "node:fs";
import { PrismaClient, type Role, type Tier } from "@prisma/client";
import bcrypt from "bcryptjs";
import {
  checkLocalTestDatabase,
  checkPasswordSetting,
  checkServerAddress,
} from "./testLoginGuard";

// Values already set in the shell win over .env (Node never overrides them).
if (existsSync(".env")) process.loadEnvFile(".env");

type TestLogin = {
  email: string;
  name: string;
  role: Role;
  tier: Tier;
  passwordSetting: "TEST_LOGIN_PASSWORD" | "TEST_ADMIN_PASSWORD" | "TEST_AGENCY_PASSWORD";
  agency: boolean;
};

const TEST_LOGINS: TestLogin[] = [
  { email: "tester@opip.test", name: "Test Member", role: "USER", tier: "FREE", passwordSetting: "TEST_LOGIN_PASSWORD", agency: false },
  { email: "admin-tester@opip.test", name: "Test Admin", role: "ADMIN", tier: "FREE", passwordSetting: "TEST_ADMIN_PASSWORD", agency: false },
  // PREMIUM, like the seed's own agency login, so the agency portal is complete.
  { email: "agency-tester@opip.test", name: "Test Agency", role: "AGENCY", tier: "PREMIUM", passwordSetting: "TEST_AGENCY_PASSWORD", agency: true },
];

const SAMPLE_AGENCY_SLUG = "bay-estates";

function stop(message: string): never {
  console.error(message);
  process.exit(1);
}

async function main() {
  // Checks 1–3, before connecting.
  const guard = checkLocalTestDatabase(process.env);
  if (!guard.ok) stop(guard.reason);
  const { database } = guard;

  // Every password setting present and long enough, before any write.
  for (const login of TEST_LOGINS) {
    const problem = checkPasswordSetting(login.passwordSetting, process.env[login.passwordSetting]);
    if (problem) stop(problem);
  }

  // One client for everything: check 4 and every write go through it.
  const prisma = new PrismaClient();
  try {
    // Check 4: the server itself confirms it is on this Mac.
    const rows = await prisma.$queryRaw<{ addr: string | null }[]>`SELECT inet_server_addr()::text AS addr`;
    const serverCheck = checkServerAddress(rows[0]?.addr ?? null, database);
    if (!serverCheck.ok) stop(serverCheck.reason);

    const agency = await prisma.agency.findUnique({
      where: { slug: SAMPLE_AGENCY_SLUG },
      select: { id: true },
    });
    if (!agency) {
      stop(`The sample agency "${SAMPLE_AGENCY_SLUG}" is missing — run \`npm run db:seed\` first.`);
    }

    console.log(`Test logins on database "${database}" (${guard.host}):`);
    for (const login of TEST_LOGINS) {
      const password = process.env[login.passwordSetting] as string;
      const existing = await prisma.user.findUnique({
        where: { email: login.email },
        select: { passwordHash: true, emailVerified: true },
      });
      const passwordMatches =
        !!existing?.passwordHash && (await bcrypt.compare(password, existing.passwordHash));
      const passwordHash = passwordMatches
        ? existing!.passwordHash!
        : await bcrypt.hash(password, 10);
      const fields = {
        name: login.name,
        role: login.role,
        tier: login.tier,
        agencyId: login.agency ? agency.id : null,
        passwordHash,
        emailVerified: existing?.emailVerified ?? new Date(),
      };
      await prisma.user.upsert({
        where: { email: login.email },
        update: fields,
        create: { email: login.email, ...fields },
      });
      const what = !existing ? "created" : passwordMatches ? "checked, password unchanged" : "refreshed, password updated";
      console.log(`  ${login.email} (${login.role.toLowerCase()}, password from ${login.passwordSetting}): ${what}`);
    }
    console.log("Sign in at /en/login or /ar/login.");
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  // Only the error's type and code: a message can quote the database address.
  const type = err instanceof Error ? err.name : typeof err;
  const code = (err as { code?: unknown } | null)?.code;
  console.error(`Test login failed: ${type}${typeof code === "string" ? ` (${code})` : ""}.`);
  process.exit(1);
});
