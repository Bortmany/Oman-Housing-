import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";

// The "Page not found" screen, drawn on the server inside the locale layout,
// so it is in the visitor's language and direction, themed from the first
// paint and readable with JavaScript off. Used by the catch-all page (every
// not-found address the request guard answers) and by not-found.tsx (the
// in-app navigation fallback).
export async function NotFoundScreen() {
  const t = await getTranslations("common");
  return (
    <div className="mx-auto max-w-xl px-4 py-16 text-center">
      <h1 className="text-2xl font-semibold text-stone-900 dark:text-stone-100">{t("notFound")}</h1>
      <p className="mt-2 text-stone-600 dark:text-stone-300">{t("notFoundHint")}</p>
      <Link
        href="/"
        className="mt-6 inline-flex min-h-11 items-center justify-center rounded-lg bg-teal-800 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800 active:bg-teal-900 dark:bg-teal-600 dark:hover:bg-teal-500 dark:active:bg-teal-700"
      >
        {t("goHome")}
      </Link>
    </div>
  );
}
