'use client';

import Link from 'next/link';
import { Plus } from 'lucide-react';
import { useGuide } from '@/components/features/guide/GuideProvider';
import { buttonVariants } from '@/components/ui/button';

/** The desktop main area before there are any projects. */
export function FirstProject() {
  const { openGuide } = useGuide();

  return (
    <div className="flex min-h-0 flex-1 items-center justify-center px-8">
      <div className="max-w-sm">
        <h2 className="font-serif text-heading font-normal">Start your first project</h2>
        <p className="mt-3 text-muted-foreground">
          Each project gets its own paint colour, with its time, furniture and
          invoices in one place.
        </p>
        <div className="mt-6 flex items-center gap-5">
          <Link href="/projects/new" className={buttonVariants({ size: 'lg' })}>
            <Plus aria-hidden="true" />
            New project
          </Link>
          <button
            type="button"
            onClick={openGuide}
            className="inline-flex min-h-11 items-center text-label underline underline-offset-3"
          >
            See how Maison works
          </button>
        </div>
      </div>
    </div>
  );
}
