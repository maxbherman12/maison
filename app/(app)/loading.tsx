import { AppShell } from '@/components/layout/AppShell';
import { Skeleton, SkeletonRow } from '@/components/ui/skeleton';

/** A neutral page shape: a heading, a figure, and a few rows. */
export default function Loading() {
  return (
    <AppShell>
      <div role="status" className="mx-auto grid max-w-3xl gap-3">
        <span className="sr-only">Loading…</span>
        <Skeleton className="h-3 w-24" />
        <Skeleton className="h-12 w-56" />
        <div className="pt-4">
          {Array.from({ length: 4 }, (_, index) => (
            <SkeletonRow key={index} />
          ))}
        </div>
      </div>
    </AppShell>
  );
}
