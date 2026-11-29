import { notFound } from "next/navigation";
import { enforceOwnerPage } from "@/lib/listings/ownerGuard";
import { listingForActor } from "@/lib/listings/core";

// The ownership check for one listing, done HERE — above this page's
// loading skeleton — so a listing that is missing or someone else's gets a
// real "not found" (HTTP 404), not a not-found screen sent as "OK" (200).
// Once a skeleton has started showing, the answer's status can no longer
// change (Next.js streaming), which is why the check can't live in the page
// alone. The page asks again for the full listing; both ask for "this id AND
// this owner", so the two can never disagree.
export default async function OwnerListingLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ id: string }>;
}) {
  const actor = await enforceOwnerPage(); // guard BEFORE any query
  const { id } = await params;
  if (!(await listingForActor(actor, id))) notFound();
  return children;
}
