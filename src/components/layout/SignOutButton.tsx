"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { signOut } from "next-auth/react";
import { Tooltip } from "@/components/ui/Tooltip";

// A plain button (not a form submit) that signs this device out. It lives in
// its own group in the header, away from Account, so a tap on Account can never
// sign anyone out. After sign-out the home page shows a small "Signed out." note.
export function SignOutButton() {
  const t = useTranslations("nav");
  const locale = useLocale();
  const [pending, setPending] = useState(false);

  return (
    <Tooltip label={t("signOutHint")} side="bottom">
      <button
        type="button"
        disabled={pending}
        aria-busy={pending}
        onClick={() => {
          setPending(true);
          void signOut({ redirectTo: `/${locale}?signedOut=1` });
        }}
        className="inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-lg px-2 text-sm sm:px-3 font-medium text-stone-600 ring-1 ring-stone-300 hover:bg-stone-100 hover:text-rose-700 active:bg-stone-200 disabled:opacity-60 dark:text-stone-300 dark:ring-stone-700 dark:hover:bg-stone-800 dark:hover:text-rose-300 dark:active:bg-stone-700"
      >
        {/* On a phone the door icon stands in for the words (still read out
            by screen readers); from 640 px the words show again. */}
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className="size-5 sm:hidden rtl:-scale-x-100">
          <path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3" />
          <path d="M10 17l-5-5 5-5" />
          <path d="M5 12h11" />
        </svg>
        <span className="sr-only sm:not-sr-only">
          {pending ? t("signingOut") : t("signOut")}
        </span>
      </button>
    </Tooltip>
  );
}
