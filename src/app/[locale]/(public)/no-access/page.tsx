import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { auth } from "@/auth";
import { ButtonLink } from "@/components/ui/Button";

// Where a signed-in account lands when it opens a page meant for another kind
// of account (a buyer opening /admin, an admin opening /agency). The gate in
// src/proxy.ts sends them here before the protected page can render, instead
// of showing the sign-in form again as if they were signed out.
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("noAccess");
  return { title: t("title"), robots: { index: false, follow: false } };
}

export default async function NoAccessPage() {
  const [t, session] = await Promise.all([getTranslations("noAccess"), auth()]);
  return (
    <div className="mx-auto max-w-xl px-4 py-16 text-center">
      <h1 className="text-2xl font-semibold text-stone-900 dark:text-stone-100">{t("title")}</h1>
      <p className="mt-2 text-stone-600 dark:text-stone-300">{t("body")}</p>
      <div className="mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row">
        <ButtonLink href="/">{t("home")}</ButtonLink>
        {session && (
          <ButtonLink href="/account" variant="secondary">
            {t("account")}
          </ButtonLink>
        )}
        <ButtonLink href="/login" variant="secondary">
          {t("switchAccount")}
        </ButtonLink>
      </div>
    </div>
  );
}
