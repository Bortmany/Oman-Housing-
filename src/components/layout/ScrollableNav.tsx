"use client";

import { useEffect, useRef, useState } from "react";
import { hiddenEdges, scrollStep } from "@/lib/navScroll";

// The header's main links. On a phone they sit in one line that scrolls
// sideways; whenever links are hidden past an edge, that edge fades out and
// shows an arrow (tap it to scroll), so nobody misses "Favorites" or
// "My properties". Mirrored in Arabic: the row starts on the right, so the
// "more" arrow sits on the left and points left. From 640 px the links wrap
// instead and no arrows are shown; the laptop header is unchanged.
export function ScrollableNav({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  const rowRef = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ start: false, end: false });

  useEffect(() => {
    const row = rowRef.current;
    if (!row) return;
    const update = () =>
      setEdges(hiddenEdges(row.scrollLeft, row.scrollWidth, row.clientWidth));
    update();
    row.addEventListener("scroll", update, { passive: true });
    const resize = new ResizeObserver(update);
    resize.observe(row);
    return () => {
      row.removeEventListener("scroll", update);
      resize.disconnect();
    };
  }, []);

  function scrollToward(towardEnd: boolean) {
    const row = rowRef.current;
    if (!row) return;
    const rtl = getComputedStyle(row).direction === "rtl";
    row.scrollBy({ left: scrollStep(towardEnd, rtl, row.clientWidth), behavior: "smooth" });
  }

  // Keyboard and screen-reader users reach every link directly (focusing a
  // link scrolls it into view), so the arrows are a touch/mouse aid only.
  const arrowClass =
    "absolute inset-y-0 z-10 flex w-12 items-center text-stone-500 active:text-teal-800 sm:hidden dark:text-stone-400 dark:active:text-teal-300";
  const chevron = (
    <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="size-5 rtl:rotate-180">
      <path d="M8 5l5 5-5 5" />
    </svg>
  );

  return (
    <nav
      aria-label={label}
      className="relative order-3 -mx-4 w-[calc(100%+2rem)] sm:mx-0 sm:w-full lg:order-2 lg:w-auto"
    >
      <div
        ref={rowRef}
        data-nav-row
        className="flex flex-nowrap items-center gap-1 overflow-x-auto px-4 text-sm font-medium whitespace-nowrap text-stone-600 [scrollbar-width:none] sm:flex-wrap sm:overflow-visible sm:px-0 dark:text-stone-300 [&::-webkit-scrollbar]:hidden"
      >
        {children}
      </div>
      {edges.start && (
        <button
          type="button"
          tabIndex={-1}
          aria-hidden="true"
          data-nav-arrow="start"
          onClick={() => scrollToward(false)}
          // The fade runs from the edge inward; its direction mirrors with the
          // text (the one thing logical properties can't express for a gradient).
          className={`${arrowClass} start-0 justify-start ps-2 bg-linear-to-r from-white from-40% to-transparent rtl:bg-linear-to-l dark:from-stone-900`}
        >
          <span className="rotate-180">{chevron}</span>
        </button>
      )}
      {edges.end && (
        <button
          type="button"
          tabIndex={-1}
          aria-hidden="true"
          data-nav-arrow="end"
          onClick={() => scrollToward(true)}
          className={`${arrowClass} end-0 justify-end pe-2 bg-linear-to-l from-white from-40% to-transparent rtl:bg-linear-to-r dark:from-stone-900`}
        >
          {chevron}
        </button>
      )}
    </nav>
  );
}
