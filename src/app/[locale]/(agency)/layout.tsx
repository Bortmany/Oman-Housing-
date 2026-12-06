import type { Metadata } from "next";
import { getLocale } from "next-intl/server";
import { auth } from "@/auth";
import { redirect } from "@/i18n/navigation";
import { NoBackCache } from "@/components/layout/NoBackCache";

// Everything in this group requires the AGENCY role.
// Signed-in areas are never offered to search engines (robots.txt also asks
// them to stay out; the real protection is the login gate in src/proxy.ts).
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function AgencyLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [session, locale] = await Promise.all([auth(), getLocale()]);
  // Signed out = sign in; signed in as another kind of account = a clear
  // "no access" page (src/proxy.ts does the same before anything renders).
  if (!session) redirect({ href: "/login", locale });
  else if (session.user.role !== "AGENCY") redirect({ href: "/no-access", locale });
  return (
    <>
      <NoBackCache />
      {children}
    </>
  );
}
