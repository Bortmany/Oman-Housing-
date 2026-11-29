import { notFound } from "next/navigation";
import { enforceAgencyPage } from "@/lib/listings/agencyGuard";
import { listingForActor } from "@/lib/listings/core";

// The ownership check for one listing, done HERE — above this page's
// loading skeleton — so a listing that is missing or another agency's gets a
// real "not found" (HTTP 404), not a not-found screen sent as "OK" (200).
// Once a skeleton has started showing, the answer's status can no longer
// change (Next.js streaming). The page asks again for the full listing; both
// ask for "this id AND this agency", so the two can never disagree.
export default async function AgencyListingLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ id: string }>;
}) {
  const actor = await enforceAgencyPage(); // guard BEFORE any query
  const { id } = await params;
  if (!(await listingForActor(actor, id))) notFound();
  return children;
}
