'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Button, buttonVariants } from '@/components/ui/button';
import { Sheet } from '@/components/ui/sheet';
import { cn } from '@/lib/utils';
import { GUIDE_STEPS } from './guide-steps';

/** The "How Maison works" walkthrough. Mount it to open it; it always starts at the first step. */
export function Guide({ onClose }: { onClose: () => void }) {
  const [index, setIndex] = useState(0);
  const step = GUIDE_STEPS[index];
  const last = index === GUIDE_STEPS.length - 1;

  // The arrow keys page through the steps wherever focus is inside the sheet.
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'ArrowRight') {
        setIndex((i) => Math.min(i + 1, GUIDE_STEPS.length - 1));
      } else if (event.key === 'ArrowLeft') {
        setIndex((i) => Math.max(i - 1, 0));
      }
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <Sheet
      eyebrow={`How Maison works · ${index + 1} of ${GUIDE_STEPS.length}`}
      title={step.title}
      onClose={onClose}
    >
      <div aria-live="polite">
        <step.Illustration />
        <p className="mt-4 min-h-[4.5em] text-muted-foreground">{step.body}</p>
      </div>

      <div className="mt-5 flex items-center justify-between gap-4">
        <div className="flex">
          {GUIDE_STEPS.map((item, i) => (
            <button
              key={item.id}
              type="button"
              aria-label={`Step ${i + 1}: ${item.title}`}
              aria-current={i === index ? 'step' : undefined}
              onClick={() => setIndex(i)}
              className="flex size-6 items-center justify-center"
            >
              <span
                className={cn(
                  'size-1.5 transition-colors',
                  i === index ? 'bg-foreground' : 'bg-border'
                )}
              />
            </button>
          ))}
        </div>

        <div className="flex gap-2">
          {index > 0 && (
            <Button variant="ghost" onClick={() => setIndex(index - 1)}>
              Back
            </Button>
          )}
          {last ? (
            <>
              <Link
                href="/projects/new"
                onClick={onClose}
                className={buttonVariants({ variant: 'outline' })}
              >
                Add a project
              </Link>
              <Button onClick={onClose}>Done</Button>
            </>
          ) : (
            <Button onClick={() => setIndex(index + 1)}>Next</Button>
          )}
        </div>
      </div>
    </Sheet>
  );
}
