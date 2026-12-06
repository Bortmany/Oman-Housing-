"use client";

import { useEffect } from "react";
import { useLocale } from "next-intl";
import { usePathname } from "@/i18n/navigation";
import {
  LOCALE_CARRY_KEY,
  buildCarry,
  isCarriedField,
  readCarry,
  scrollTarget,
} from "@/lib/localeCarry";

// The browser half of "keep my place when I switch language" (the rules live
// in src/lib/localeCarry.ts). saveLocaleCarry() runs in the language button
// just before the switch; <LocaleCarryRestorer /> sits in the locale layout
// and puts everything back on the page in the new language.

type Box = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;

/** Every box worth carrying, each with a stable key for this page. */
function carriedBoxes(): Array<[string, Box]> {
  const out: Array<[string, Box]> = [];
  const seen = new Map<string, number>();
  const boxes = document.querySelectorAll<Box>("main input, main textarea, main select");
  for (const box of boxes) {
    if (box.closest("[aria-hidden='true'], [data-no-carry]")) continue; // e.g. the spam trap
    const tag = box.tagName;
    const type = box instanceof HTMLInputElement ? box.type : "";
    const name = box.name || box.id;
    if (!name || !isCarriedField({ tag, type, name })) continue;
    // Prefer the id; otherwise the name plus which one it is on the page.
    let key = box.id ? `#${box.id}` : `@${box.name}`;
    if (!box.id) {
      const n = seen.get(key) ?? 0;
      seen.set(key, n + 1);
      key = `${key}:${n}`;
    }
    out.push([key, box]);
  }
  return out;
}

/** Write down where you are and what you typed, just before switching. */
export function saveLocaleCarry(path: string) {
  try {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    const pressed = [...document.querySelectorAll<HTMLButtonElement>("main button[aria-pressed='true'][id]")].map(
      (b) => b.id,
    );
    const carry = buildCarry({
      path,
      scrollY: window.scrollY,
      scrollRatio: max > 0 ? window.scrollY / max : 0,
      fields: carriedBoxes().map(([key, box]) => [key, box.value]),
      pressed,
      savedAt: Date.now(),
    });
    sessionStorage.setItem(LOCALE_CARRY_KEY, JSON.stringify(carry));
  } catch {
    // Storage blocked (private mode etc.): the switch still works, just fresh.
  }
}

/** Set a box's value the way typing would, so React's own state follows. */
function typeInto(box: Box, value: string) {
  if (box.value === value) return;
  const proto =
    box instanceof HTMLTextAreaElement
      ? HTMLTextAreaElement.prototype
      : box instanceof HTMLSelectElement
        ? HTMLSelectElement.prototype
        : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, "value")?.set?.call(box, value);
  box.dispatchEvent(new Event(box instanceof HTMLSelectElement ? "change" : "input", { bubbles: true }));
}

/** The note being restored right now (one at a time, across re-renders). */
let restoring: number | null = null;

/**
 * Put the page back the way it was. Runs on its own timers rather than inside
 * one React effect: the switch re-renders the page more than once (the
 * address and the language update separately), and an effect clean-up must
 * not cancel a restore that is half done.
 */
function restore(pathname: string) {
  let raw: string | null = null;
  try {
    raw = sessionStorage.getItem(LOCALE_CARRY_KEY);
  } catch {
    return;
  }
  const carry = readCarry(raw, pathname, Date.now());
  if (!carry || restoring === carry.savedAt) return;
  restoring = carry.savedAt;

  // Parts of a page can arrive a moment later (streamed sections), so try a
  // few times over ~2.5 s — but stop the moment the visitor scrolls or types
  // themselves, so we never fight them.
  let stopped = false;
  const events = ["wheel", "touchmove", "keydown", "mousedown"] as const;
  const stop = () => {
    stopped = true;
  };
  const pendingFields = new Map(Object.entries(carry.fields));
  const pendingPressed = new Set(carry.pressed);

  const attempt = () => {
    if (stopped) return;
    for (const id of [...pendingPressed]) {
      const button = document.getElementById(id);
      if (!(button instanceof HTMLButtonElement)) continue;
      if (button.getAttribute("aria-pressed") === "false") button.click();
      pendingPressed.delete(id);
    }
    if (pendingFields.size > 0) {
      const boxes = new Map(carriedBoxes());
      for (const [key, value] of [...pendingFields]) {
        const box = boxes.get(key);
        if (!box || box.disabled) continue;
        typeInto(box, value);
        pendingFields.delete(key);
      }
    }
    const max = document.documentElement.scrollHeight - window.innerHeight;
    window.scrollTo({ top: scrollTarget(carry, max), behavior: "instant" });
  };
  const finish = () => {
    events.forEach((e) => window.removeEventListener(e, stop));
    try {
      sessionStorage.removeItem(LOCALE_CARRY_KEY); // used once
    } catch {
      // ignore
    }
    restoring = null;
  };

  attempt();
  // Listeners go on after the first jump so our own scroll doesn't count.
  window.setTimeout(() => events.forEach((e) => window.addEventListener(e, stop, { passive: true })), 0);
  for (const ms of [60, 150, 350, 800, 1500, 2500]) window.setTimeout(attempt, ms);
  window.setTimeout(finish, 2600);
}

export function LocaleCarryRestorer() {
  const locale = useLocale();
  const pathname = usePathname();

  useEffect(() => {
    restore(pathname);
  }, [locale, pathname]);

  return null;
}
