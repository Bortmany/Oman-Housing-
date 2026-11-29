import { notFound } from "next/navigation";
import { enforceAdminPage } from "@/lib/require-admin";
import { prisma } from "@/lib/prisma";

// "Does this ad campaign exist?" is asked HERE — above this page's loading skeleton —
// so a missing one gets a real "not found" (HTTP 404), not a not-found screen
// sent as "OK" (200). Once a skeleton has started showing, the answer's status
// can no longer change (Next.js streaming). The page still loads the full
// record and keeps its own notFound() for a record deleted in between.
export default async function AdminAdLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ id: string }>;
}) {
  await enforceAdminPage(); // guard BEFORE any DB query (see require-admin.ts)
  const { id } = await params;
  const found = await prisma.adCampaign.findUnique({ where: { id }, select: { id: true } });
  if (!found) notFound();
  return children;
}
