"use client";

import { useTranslations } from "next-intl";
import { THEMES, type Theme } from "./theme";
import { useTheme } from "./ThemeProvider";

// One small pill in the header, styled like the language switcher next to it.
// Each click moves to the next setting: Light → Dark → System → Light.
const GLYPHS: Record<Theme, string> = {
  light: "☀",
  dark: "☾",
  system: "◐",
};

export function ThemeToggle() {
  const t = useTranslations("theme");
  const { theme, setTheme } = useTheme();

  const next = THEMES[(THEMES.indexOf(theme) + 1) % THEMES.length];

  return (
    // The button's name and tooltip live on the three labels, not on the
    // button: CSS shows only the label the pre-paint script picked (the
    // others are display:none, so screen readers skip them too), so name,
    // tooltip and visible text agree from the first paint — before React
    // has loaded and knows the setting itself.
    <button
      type="button"
      onClick={() => setTheme(next)}
      className="inline-flex min-h-11 min-w-11 items-stretch justify-center rounded-lg text-sm font-semibold text-stone-600 ring-1 ring-stone-300 hover:bg-stone-100 dark:text-stone-300 dark:ring-stone-700 dark:hover:bg-stone-800"
    >
      {/* All three labels are drawn; CSS (globals.css, "theme-label") shows
          the one the pre-paint script wrote on <html>, so the button never
          shows the wrong setting while the page loads. Each label fills the
          whole button, so its tooltip shows wherever the pointer is. */}
      {THEMES.map((mode) => {
        const after = THEMES[(THEMES.indexOf(mode) + 1) % THEMES.length];
        return (
          <span
            key={mode}
            className="theme-label flex-1 items-center justify-center gap-1.5 px-2"
            data-theme-label={mode}
            title={t("switchTo", { mode: t(after) })}
          >
            <span aria-hidden="true">{GLYPHS[mode]}</span>
            <span aria-hidden="true" className="hidden sm:inline">{t(mode)}</span>
            <span className="sr-only">{`${t("label")}: ${t(mode)}`}</span>
          </span>
        );
      })}
    </button>
  );
}
