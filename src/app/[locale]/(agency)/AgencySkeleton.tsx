import { Skeleton, SkeletonTableRows } from "@/components/ui/Skeleton";

// The generic agency-portal skeleton, shown by each agency loading.tsx. It
// lives here (not as one loading.tsx for the whole group) so the listing page
// can check ownership above its skeleton and answer a real 404.
// A generic shape: heading, action button, then a table.
export function AgencySkeleton() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-10 w-32" />
      </div>

      <div className="mt-6 rounded-xl bg-white p-5 shadow-sm ring-1 ring-stone-200 dark:bg-stone-900 dark:ring-stone-800">
        <SkeletonTableRows rows={6} cols={4} />
      </div>
    </div>
  );
}
