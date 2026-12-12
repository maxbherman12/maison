'use client';

import { useParams } from 'next/navigation';
import { Skeleton, SkeletonRow } from '@/components/ui/skeleton';
import { WallTransition } from './WallTransition';

const rows = (count: number) =>
  Array.from({ length: count }, (_, index) => <SkeletonRow key={index} />);

/** Placeholder blocks on the wall: the paint's own ink, faint. */
const ON_WALL = 'bg-primary-foreground/15';

/**
 * The loading state inside the projects layout. With a project in the URL it
 * already wears that project's paint (from `PaintPane`), and on phones its
 * wall carries the same view transition name as the list stripe, so the
 * stripe grows into it. Without one (the phone list) it is just rows.
 */
export function ProjectLoading() {
  const { id } = useParams<{ id?: string }>();

  return (
    <div role="status" className="flex min-h-0 flex-1 flex-col">
      <span className="sr-only">Loading…</span>

      <div className="flex min-h-0 flex-1 flex-col md:hidden">
        {id ? (
          <WallTransition id={id}>
            <div className="grid gap-3 bg-primary px-6 pt-[max(1rem,env(safe-area-inset-top))] pb-4">
              <Skeleton className={`ml-6 h-9 w-3/5 ${ON_WALL}`} />
              <div className="flex items-end justify-between gap-4">
                <Skeleton className={`ml-6 h-3 w-2/5 ${ON_WALL}`} />
                <Skeleton className={`h-8 w-28 ${ON_WALL}`} />
              </div>
            </div>
          </WallTransition>
        ) : null}
        <div className="px-6 pt-4">{rows(5)}</div>
      </div>

      <div className="hidden min-h-0 flex-1 flex-col md:flex">
        <div className="flex items-end justify-between gap-6 bg-primary px-8 py-6">
          <div className="grid gap-3">
            <Skeleton className={`h-12 w-80 ${ON_WALL}`} />
            <Skeleton className={`h-3 w-64 ${ON_WALL}`} />
          </div>
          <div className="grid justify-items-end gap-3">
            <Skeleton className={`h-12 w-44 ${ON_WALL}`} />
            <Skeleton className={`h-12 w-64 ${ON_WALL}`} />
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
