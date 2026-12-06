// The admin review queue ("Needs review"): what counts as waiting, in one
// place, so the dashboard tile and the review page always agree.
//
// The review page shows at most REVIEW_PAGE_SIZE rows of each kind (oldest
// listings first, newest figures first); its headings show the true totals
// from countReviewQueue(), with a "showing X of Y" note when a list is cut.

import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

/** Most rows of each kind the review page draws at once. */
export const REVIEW_PAGE_SIZE = 100;

export const reviewListingWhere = { status: "PENDING_REVIEW" } satisfies Prisma.ListingWhereInput;

export const reviewPropertyWhere = {
  provenance: "USER_SUBMITTED",
  verifiedAt: null,
  // A property whose only listings are unfinished drafts is not in the queue.
  OR: [{ listings: { none: {} } }, { listings: { some: { status: { not: "DRAFT" } } } }],
} satisfies Prisma.PropertyWhereInput;

export const reviewStatWhere = { provenance: "USER_SUBMITTED", verifiedAt: null } satisfies Prisma.MarketStatWhereInput;

export type ReviewCounts = {
  agencyListings: number;
  ownerListings: number;
  properties: number;
  stats: number;
  total: number;
};

/** The true number waiting in each part of the queue (not capped). */
export async function countReviewQueue(): Promise<ReviewCounts> {
  const [agencyListings, ownerListings, properties, stats] = await Promise.all([
    prisma.listing.count({ where: { ...reviewListingWhere, agencyId: { not: null } } }),
    prisma.listing.count({ where: { ...reviewListingWhere, agencyId: null } }),
    prisma.property.count({ where: reviewPropertyWhere }),
    prisma.marketStat.count({ where: reviewStatWhere }),
  ]);
  return {
    agencyListings,
    ownerListings,
    properties,
    stats,
    total: agencyListings + ownerListings + properties + stats,
  };
}
