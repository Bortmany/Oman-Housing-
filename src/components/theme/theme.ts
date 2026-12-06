// The shared facts about the light/dark setting — imported by both the server
// layout (for the pre-paint script) and the client provider, so the key and the
// allowed values are written down exactly once.

export const THEME_STORAGE_KEY = "oman-theme";

export const THEMES = ["light", "dark", "system"] as const;
export type Theme = (typeof THEMES)[number];

/** Missing or unreadable choice = light, the app's original look. */
export const DEFAULT_THEME: Theme = "light";

export const DARK_MEDIA_QUERY = "(prefers-color-scheme: dark)";

/**
 * Attribute on <html> holding the visitor's SETTING (light / dark / system),
 * set by the pre-paint script and kept in step by ThemeProvider. The header's
 * theme button draws all three labels and CSS (globals.css) shows the one
 * this names — so the label is right from the first paint, before React
 * loads. No attribute (scripts off, storage blocked) = the Light label,
 * matching the light page those visitors get.
 */
export const THEME_ATTR = "data-theme";

/**
 * Runs in the page <head> BEFORE the browser paints anything, so a visitor who
 * chose dark never sees a white flash while React loads. It only adds/removes
 * the `dark` class on <html>; everything else is CSS. Wrapped in try/catch
 * because localStorage throws in private-mode / storage-blocked browsers, and a
 * theme preference must never break the page.
 *
 * It also writes the setting itself to <html> (THEME_ATTR), so the theme
 * button shows the right label before React loads.
 *
 * It also marks <html> with a `js` class (outside the try, so it always
 * happens). CSS that hides content until a script reveals it — the landing
 * page's scroll-reveal — only applies under `.js`, so with scripts blocked
 * or failing, that content is simply visible.
 */
export const THEME_INIT_SCRIPT = `(function(){document.documentElement.classList.add("js");try{var t=localStorage.getItem(${JSON.stringify(
  THEME_STORAGE_KEY,
)});var d=t==="dark"||(t==="system"&&window.matchMedia(${JSON.stringify(
  DARK_MEDIA_QUERY,
)}).matches);document.documentElement.classList.toggle("dark",d);document.documentElement.setAttribute(${JSON.stringify(
  THEME_ATTR,
)},t==="dark"||t==="system"?t:"light")}catch(e){}})()`;
