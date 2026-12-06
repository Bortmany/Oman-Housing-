import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { NotFoundScreen } from "@/components/layout/NotFoundScreen";

// Shown inside the locale layout when a page calls notFound() during in-app
// navigation. Full page loads of not-found addresses are answered earlier, by
// the request guard (src/proxy.ts → the catch-all page), because a notFound()
// during the first server render gets a bare emergency page instead.
// The title below is also the one a 404 full page load shows: with a 404
// status Next.js takes the page title from this file, not from the page.
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("common");
  return { title: t("notFound"), robots: { index: false, follow: false } };
}

export default function LocaleNotFound() {
  return <NotFoundScreen />;
}
