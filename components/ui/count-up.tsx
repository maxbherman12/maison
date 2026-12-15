'use client';

import { useEffect, useRef, useState } from 'react';

const DURATION_MS = 650;

/** Ease-out cubic, close to `--ease-gallery`. */
const ease = (progress: number) => 1 - Math.pow(1 - progress, 3);

/**
 * A number that rolls to its new value when it changes. It renders the real
 * value on the server and on first paint, so nothing flashes, unless `from`
 * asks for an opening roll (only for content that appears after an action).
 * Under reduced motion it simply shows the value.
 */
export function CountUp({
  value,
  format,
  from = value,
  className,
}: {
  value: number;
  format: (value: number) => string;
  /** Where the first roll starts. Defaults to no opening roll. */
  from?: number;
  className?: string;
}) {
  const [shown, setShown] = useState(from);
  const current = useRef(from);

  useEffect(() => {
    const start = current.current;
    if (start === value) return;

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      current.current = value;
      setShown(value);
      return;
    }

    let frame = 0;
    const startedAt = performance.now();
    const tick = (now: number) => {
      const progress = Math.min(1, (now - startedAt) / DURATION_MS);
      const next = Math.round(start + (value - start) * ease(progress));
      current.current = next;
      setShown(next);
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value]);

  return (
    <span className={className}>
      <span aria-hidden="true">{format(shown)}</span>
      <span className="sr-only">{format(value)}</span>
    </span>
  );
}
