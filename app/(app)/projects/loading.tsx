import { Skeleton, SkeletonRow } from '@/components/ui/skeleton';

const rows = (count: number) =>
  Array.from({ length: count }, (_, index) => <SkeletonRow key={index} />);

/**
 * Shown inside the projects layout, so the desktop sidebar stays put while a
 * project loads. Phones get rows, which fit both the list and a project.
 */
export default function ProjectsLoading() {
  return (
    <div role="status" className="flex min-h-0 flex-1 flex-col">
      <span className="sr-only">Loading…</span>

      <div className="px-6 pt-4 md:hidden">{rows(5)}</div>

      <div className="hidden min-h-0 flex-1 flex-col md:flex">
        <div className="flex items-end justify-between gap-6 bg-muted px-8 py-6">
          <div className="grid gap-3">
            <Skeleton className="h-12 w-80 bg-border" />
            <Skeleton className="h-3 w-64 bg-border" />
          </div>
          <div className="grid justify-items-end gap-3">
            <Skeleton className="h-12 w-44 bg-border" />
            <Skeleton className="h-12 w-64 bg-border" />
          </div>
        </div>
        <div className="grid flex-1 grid-cols-[1.2fr_1fr_1fr] divide-x divide-border">
          {[4, 3, 2].map((count, index) => (
            <div key={index} className="px-5.5 pt-4">
              <Skeleton className="mb-2 h-3 w-28" />
              {rows(count)}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
