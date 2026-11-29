import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Tooltip } from "@/components/ui/Tooltip";
import { toggleFavoriteAction } from "@/app/[locale]/(app)/favorites/actions";

// Zero-JS favorite toggle: a plain server-action form when signed in, a link
// to login (with a callback back here) when signed out.
export function FavoriteButton({
  listingId,
  favorited,
  signedIn,
  redirectTo,
}: {
  listingId: string;
  favorited: boolean;
  signedIn: boolean;
  redirectTo: string;
}) {
  const t = useTranslations("favorites");

  // The pill stays visually small, but the link/button around it is taller:
  // 8px of padding above and below (cancelled by a matching negative margin,
  // so nothing around it moves) gives a tappable area of roughly 44px — the
  // minimum comfortable touch target. The sideways stretch stays at 4px so it
  // can't swallow taps meant for the provenance badge sitting right beside it.
  // The pill is an inner span, so the heart sits inside its own box with
  // nothing spilling past the edges.
  const hit = "inline-flex -mx-1 -my-2 px-1 py-2";
  const pill =
    "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-sm ring-1 ring-inset transition-colors " +
    (favorited
      ? "bg-rose-50 text-rose-700 ring-rose-600/30 group-hover:bg-rose-100 dark:bg-rose-950 dark:text-rose-300 dark:ring-rose-400/30 dark:group-hover:bg-rose-900"
      : "bg-white text-stone-500 ring-stone-300 group-hover:bg-stone-100 dark:bg-stone-900 dark:text-stone-400 dark:ring-stone-700 dark:group-hover:bg-stone-800");
  const cls = `group ${hit}`;

  if (!signedIn) {
    return (
      <Tooltip label={t("signInToSave")}>
        <Link
          href={{ pathname: "/login", query: { callbackUrl: redirectTo } }}
          className={cls}
          aria-label={t("signInToSave")}
        >
          <span className={pill}>♡</span>
        </Link>
      </Tooltip>
    );
  }

  // The label tells you what pressing the heart will do, and doubles as the
  // screen-reader name for the button (saved vs. not saved).
  const actionLabel = favorited ? t("remove") : t("add");

  return (
    <Tooltip label={actionLabel}>
      <form action={toggleFavoriteAction}>
        <input type="hidden" name="listingId" value={listingId} />
        <input type="hidden" name="redirectTo" value={redirectTo} />
        <button type="submit" className={cls} aria-label={actionLabel}>
          <span className={pill}>{favorited ? "♥" : "♡"}</span>
        </button>
      </form>
    </Tooltip>
  );
}
