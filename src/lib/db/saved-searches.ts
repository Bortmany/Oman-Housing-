import { z } from "zod";
import { getTranslations } from "next-intl/server";
import { prisma } from "@/lib/prisma";
import { localName } from "@/lib/i18nData";
import { formatOMRWhole } from "@/lib/money";
import { routing } from "@/i18n/routing";
import {
  MAX_SAVED_SEARCHES,
  savedSearchDisplayName,
  searchQueryToObject,
  type Frequency,
} from "@/lib/savedSearch";

// Saved property searches. Every query here is scoped to the signed-in user's
// own id — a saved search belongs to one account and nobody else can read or
// delete it.

/**
 * The user's saved searches, each with `displayName` in the viewing language:
 * a name the site made from the filters is made again in `locale` ("For rent"
 * reads "للإيجار" on the Arabic page, whichever language it was saved in); a
 * name that is not one of the site's own stays exactly as stored.
 */
export async function savedSearchesForUser(userId: string, locale: string) {
  const rows = await prisma.savedSearch.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take: MAX_SAVED_SEARCHES,
  });
  return Promise.all(
    rows.map(async (row) => {
      const generated: Record<string, string> = {};
      try {
        for (const l of routing.locales) generated[l] = await describeSearch(row.query, l);
      } catch {
        // A lookup failure must never hide the list: show the stored name.
        return { ...row, displayName: row.name };
      }
      return { ...row, displayName: savedSearchDisplayName(row.name, generated, locale) };
    }),
  );
}

export async function countSavedSearches(userId: string): Promise<number> {
  return prisma.savedSearch.count({ where: { userId } });
}

/** Already saved this exact search? Then don't store it twice. */
export async function findSavedSearchByQuery(userId: string, query: string) {
  return prisma.savedSearch.findFirst({ where: { userId, query } });
}

export async function createSavedSearch(input: {
  userId: string;
  name: string;
  query: string;
  frequency: Frequency;
}) {
  return prisma.savedSearch.create({ data: input });
}

/** Delete only if it belongs to this user (returns how many rows went). */
export async function deleteSavedSearch(
  userId: string,
  id: string,
): Promise<number> {
  const { count } = await prisma.savedSearch.deleteMany({
    where: { id, userId },
  });
  return count;
}

// ---------- The name a search is given ----------

const PROPERTY_TYPES = z.enum([
  "APARTMENT", "VILLA", "TOWNHOUSE", "PENTHOUSE",
  "LAND", "OFFICE", "RETAIL", "WAREHOUSE",
]);
const OWNERSHIP = z.enum([
  "OMANI_ONLY", "GCC_ELIGIBLE", "FOREIGN_ITC", "UNKNOWN",
]);

const MAX_NAME_LENGTH = 120;

/**
 * A plain-language name for a search, built from its filters — e.g.
 * "Al Mouj · Villa · For sale · up to OMR 250,000", in the given language.
 * Stored once when the search is saved, and worked out again in the viewing
 * language every time it is shown (see savedSearchesForUser).
 */
export async function describeSearch(query: string, locale: string): Promise<string> {
  const params = searchQueryToObject(query);
  const [t, te, tm] = await Promise.all([
    getTranslations({ locale, namespace: "properties" }),
    getTranslations({ locale, namespace: "enums" }),
    getTranslations({ locale, namespace: "searchMap" }),
  ]);

  const parts: string[] = [];

  if (params.hood) {
    const hood = await prisma.neighborhood.findUnique({
      where: { slug: params.hood },
      select: { nameEn: true, nameAr: true },
    });
    if (hood) parts.push(localName(locale, hood.nameEn, hood.nameAr));
  }

  const type = PROPERTY_TYPES.safeParse(params.type);
  if (type.success) parts.push(te(`propertyType.${type.data}`));

  if (params.listingType === "SALE" || params.listingType === "RENT") {
    parts.push(params.listingType === "SALE" ? t("sale") : t("rent"));
  }

  if (params.beds && Number.isFinite(Number(params.beds))) {
    parts.push(t("bedroomsPlus", { count: Number(params.beds) }));
  }

  if (params.minPrice && Number.isFinite(Number(params.minPrice))) {
    parts.push(t("chipMinPrice", { value: formatOMRWhole(params.minPrice, locale) }));
  }
  if (params.maxPrice && Number.isFinite(Number(params.maxPrice))) {
    parts.push(t("chipMaxPrice", { value: formatOMRWhole(params.maxPrice, locale) }));
  }

  const ownership = OWNERSHIP.safeParse(params.ownership);
  if (ownership.success) parts.push(te(`ownership.${ownership.data}`));

  // searchQueryToObject only returns the four box values when all are valid.
  if (params.n && params.s && params.e && params.w) {
    parts.push(await describeArea(params, locale, tm));
  }

  const name = parts.length > 0 ? parts.join(" · ") : t("savedSearchAll");
  return name.slice(0, MAX_NAME_LENGTH);
}

type Translate = (key: string, values?: Record<string, string>) => string;

/**
 * "Map area: Al Mouj, Qurum" — the neighbourhoods whose centre lies inside the
 * saved box (up to 3, then "+N"). With none inside, a short rounded centre
 * ("Map area near 23.60, 58.40") so two different areas never look the same.
 */
async function describeArea(
  box: Record<string, string>,
  locale: string,
  tm: Translate,
): Promise<string> {
  const n = Number(box.n), s = Number(box.s), e = Number(box.e), w = Number(box.w);
  try {
    const hoods = await prisma.neighborhood.findMany({
      where: { lat: { gte: s, lte: n }, lng: { gte: w, lte: e } },
      select: { nameEn: true, nameAr: true },
      orderBy: { nameEn: "asc" },
      take: 4,
    });
    if (hoods.length > 0) {
      const names = hoods.slice(0, 3).map((h) => localName(locale, h.nameEn, h.nameAr));
      const places = names.join(locale === "ar" ? "، " : ", ") + (hoods.length > 3 ? " …" : "");
      return tm("areaChipIn", { places });
    }
  } catch {
    // Fall through to the coordinates: a name lookup must never block saving.
  }
  return tm("areaChipCoords", {
    lat: ((n + s) / 2).toFixed(2),
    lng: ((e + w) / 2).toFixed(2),
  });
}
