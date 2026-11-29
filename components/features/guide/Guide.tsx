'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Button, buttonVariants } from '@/components/ui/button';
import { Sheet } from '@/components/ui/sheet';
import { cn } from '@/lib/utils';
import { GUIDE_STEPS } from './guide-steps';

const LAST = GUIDE_STEPS.length - 1;

/** The "How Maison works" walkthrough. Mount it to open it; it always starts at the first step. */
export function Guide({ onClose }: { onClose: () => void }) {
  // `forward` picks which side the next step slides in from.
  const [{ index, forward }, setPosition] = useState({ index: 0, forward: true });
  const step = GUIDE_STEPS[index];

  function goTo(next: number) {
    const clamped = Math.min(Math.max(next, 0), LAST);
    setPosition((current) =>
      clamped === current.index ? current : { index: clamped, forward: clamped > current.index }
    );
  }

  // The arrow keys page through the steps wherever focus is inside the sheet.
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
      const delta = event.key === 'ArrowRight' ? 1 : -1;
      setPosition((current) => {
        const next = Math.min(Math.max(current.index + delta, 0), LAST);
        return next === current.index ? current : { index: next, forward: delta > 0 };
      });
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
      {/* Keyed by step so each one remounts and plays its entrance. */}
      <div
        key={step.id}
        aria-live="polite"
        className={forward ? 'motion-safe:animate-step-next' : 'motion-safe:animate-step-back'}
      >
        <step.Illustration />
        <p
          className="mt-4 min-h-[4.5em] text-muted-foreground motion-safe:animate-rise"
          style={{ animationDelay: '160ms' }}
        >
          {step.body}
        </p>
      </div>

      <div className="mt-5 flex items-center justify-between gap-4">
        <div className="flex">
          {GUIDE_STEPS.map((item, i) => (
            <button
              key={item.id}
              type="button"
              aria-label={`Step ${i + 1}: ${item.title}`}
              aria-current={i === index ? 'step' : undefined}
              onClick={() => goTo(i)}
              className="flex h-6 min-w-6 items-center justify-center"
            >
              <span
                className={cn(
                  'h-1.5 transition-all duration-300 ease-(--ease-gallery)',
                  i === index ? 'w-4 bg-foreground' : 'w-1.5 bg-border'
                )}
              />
            </button>
          ))}
        </div>

        <div className="flex gap-2">
          {index > 0 && (
            <Button variant="ghost" onClick={() => goTo(index - 1)}>
              Back
            </Button>
          )}
          {index === LAST ? (
            <>
              <Link
                href="/projects/new"
                onClick={onClose}
                className={cn(buttonVariants({ variant: 'outline' }), 'motion-safe:animate-pop')}
              >
                Add a project
              </Link>
              <Button onClick={onClose} className="motion-safe:animate-pop">
                Done
              </Button>
            </>
          ) : (
            <Button onClick={() => goTo(index + 1)}>Next</Button>
          )}
        </div>
      </div>
    </Sheet>
  );
}
