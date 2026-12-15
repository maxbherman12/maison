import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

/** A placeholder block while a page loads. Square, like everything else. */
export function Skeleton({ className, ...props }: ComponentProps<'span'>) {
  return (
    <span
      aria-hidden="true"
      className={cn('block bg-muted motion-safe:animate-pulse', className)}
      {...props}
    />
  );
}

/** A list row's shape: a title and a detail line, with an amount on the right. */
export function SkeletonRow({ className }: { className?: string }) {
  return (
    <span className={cn('flex min-h-14 items-center gap-3 py-1.5', className)}>
      <span className="grid flex-1 gap-1.5">
        <Skeleton className="h-4 w-3/5" />
        <Skeleton className="h-3 w-2/5" />
      </span>
      <Skeleton className="h-4 w-16" />
    </span>
  );
}
