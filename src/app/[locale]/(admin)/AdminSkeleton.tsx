import { Skeleton, SkeletonTableRows } from "@/components/ui/Skeleton";

// The generic admin skeleton, shown by each admin loading.tsx. It lives here
// (not as one loading.tsx for the whole group) so the edit pages can check
// "does this exist?" above it and answer a real 404 (see notFoundStatus.test.ts).
// A generic shape: heading, action button, filter row, then a table.
export function AdminSkeleton() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-10 w-32" />
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-6 w-24 rounded-full" />
        ))}
      </div>

      <div className="mt-6 rounded-xl bg-white p-5 shadow-sm ring-1 ring-stone-200 dark:bg-stone-900 dark:ring-stone-800">
        <SkeletonTableRows rows={8} cols={4} />
      </div>
    </div>
  );
}
