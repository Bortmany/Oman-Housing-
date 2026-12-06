"use client";

import { useLocale } from "next-intl";
import { usePathname, useRouter } from "@/i18n/navigation";
import { useSearchParams } from "next/navigation";
import { Tooltip } from "@/components/ui/Tooltip";
import { saveLocaleCarry } from "./LocaleCarry";

// Switches between English and Arabic while staying on the same page — and at
// the same place on it, with anything typed but not yet sent kept (see
// LocaleCarry.tsx). Search filters ride along in the address as before.
export function LocaleSwitcher() {
  const locale = useLocale();
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const other = locale === "ar" ? "en" : "ar";

  function switchLocale() {
    const query = Object.fromEntries(searchParams.entries());
    saveLocaleCarry(pathname);
    router.replace({ pathname, query }, { locale: other, scroll: false });
  }

  // The hint is written in the language you would switch TO, on purpose —
  // it has to be readable by someone who can't read the current language.
  const hint = other === "ar" ? "التبديل إلى العربية" : "Switch to English";

  return (
    <Tooltip label={hint} side="bottom">
      <button
        type="button"
        onClick={switchLocale}
        className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg px-2 text-sm font-semibold text-stone-600 ring-1 ring-stone-300 hover:bg-stone-100 dark:text-stone-300 dark:ring-stone-700 dark:hover:bg-stone-800"
        aria-label={hint}
      >
        {other === "ar" ? "العربية" : "EN"}
      </button>
    </Tooltip>
  );
}
