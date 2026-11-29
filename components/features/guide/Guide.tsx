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
      size="large"
    >
      {/*
        The live region stays mounted so screen readers hear each new step, and
        it clips the sideways slide: the sheet scrolls, so content pushed past
        its edge would flash a horizontal scrollbar.
      */}
      <div aria-live="polite" className="overflow-hidden">
        {/* Keyed by step so each one remounts and plays its entrance. */}
        <div
          key={step.id}
          className={forward ? 'motion-safe:animate-step-next' : 'motion-safe:animate-step-back'}
        >
          <step.Illustration />
          {/*
            Every step's text sits in the same grid cell, the others invisible,
            so the sheet is always as tall as the longest step and never jumps.
          */}
          <div className="mt-4 grid text-muted-foreground md:mt-6 md:text-lg">
            {GUIDE_STEPS.map((item) => (
              <p
                key={item.id}
                aria-hidden={item.id !== step.id}
                className={cn(
                  '[grid-area:1/1]',
                  item.id === step.id ? 'motion-safe:animate-rise' : 'invisible'
                )}
                style={{ animationDelay: '120ms' }}
              >
                {item.body}
              </p>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-4 flex justify-center md:mt-6">
        {GUIDE_STEPS.map((item, i) => (
          <button
            key={item.id}
            type="button"
            aria-label={`Step ${i + 1}: ${item.title}`}
            aria-current={i === index ? 'step' : undefined}
            onClick={() => goTo(i)}
            className="flex size-8 items-center justify-center"
          >
            <span
              className={cn(
                'h-1.5 transition-[width,background-color] duration-300 ease-(--ease-gallery)',
                i === index ? 'w-4 bg-foreground' : 'w-1.5 bg-border'
              )}
            />
          </button>
        ))}
      </div>

      {/* Full width on phones, so the last step's three buttons fit; right-aligned on desktop. */}
      <div className="mt-3 flex gap-2 md:justify-end">
        {index > 0 && (
          <Button variant="ghost" size="lg" className="shrink-0" onClick={() => goTo(index - 1)}>
            Back
          </Button>
        )}
        {index === LAST && (
          <Link
            href="/projects/new"
            onClick={onClose}
            className={cn(
              buttonVariants({ variant: 'outline', size: 'lg' }),
              'min-w-0 flex-1 md:flex-none motion-safe:animate-pop'
            )}
          >
            Add a project
          </Link>
        )}
        {/* One button that becomes Done, so focus stays on it through the last step. */}
        <Button
          size="lg"
          className="min-w-0 flex-1 md:min-w-32 md:flex-none"
          onClick={index === LAST ? onClose : () => goTo(index + 1)}
        >
          {index === LAST ? 'Done' : 'Next'}
        </Button>
      </div>
    </Sheet>
  );
}
