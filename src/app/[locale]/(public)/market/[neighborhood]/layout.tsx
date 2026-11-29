import { notFound } from "next/navigation";
import { neighborhoodBySlug } from "@/lib/db/market-stats";

// "Does this neighbourhood exist?" is asked HERE — above the page's loading
// skeleton — so an unknown address gets a real "not found" (HTTP 404), not a
// not-found screen sent as "OK" (200). Once a skeleton has started showing,
// the answer's status can no longer change (Next.js streaming). The lookup is
// cached, so the page asking again costs nothing.
export default async function NeighborhoodLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ neighborhood: string }>;
}) {
  const { neighborhood: slug } = await params;
  if (!(await neighborhoodBySlug(slug))) notFound();
  return children;
}
