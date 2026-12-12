'use client';

import Link from 'next/link';
import { Timer, X } from 'lucide-react';
import { discardTimer, startTimer } from '@/lib/actions/timer';
import { useAction } from '@/lib/actions/use-action';
import { formatElapsed } from '@/lib/domain/timer';
import { cn } from '@/lib/utils';
import { useElapsed, useRunningTimer } from './TimerProvider';

/** Starts timing this project. A timer on another project moves here. */
export function StartTimerButton({
  projectId,
  className,
}: {
  projectId: string;
  className?: string;
}) {
  const timer = useRunningTimer();
  const { run, pending, error } = useAction();
  if (timer?.projectId === projectId) return null;

  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => run(() => startTimer(projectId))}
      title={error ?? (timer ? 'Stops the timer on your other project' : undefined)}
      className={cn(
        'inline-flex min-h-8 items-center gap-1 text-label underline underline-offset-3 disabled:opacity-50 max-md:min-h-11',
        className
      )}
    >
      <Timer className="size-3.5" aria-hidden="true" />
      {timer ? 'Time this instead' : 'Start timer'}
    </button>
  );
}

/**
 * The running timer on the project's wall: the live time, Stop (which logs
 * it), and discard. Nothing when this project is not being timed.
 */
export function RunningTimerBar({ projectId }: { projectId: string }) {
  const timer = useRunningTimer();
  const running = timer?.projectId === projectId ? timer : null;
  const elapsed = useElapsed(running?.startedAt);
  const discard = useAction();
  if (!running) return null;

  return (
    <div className="col-span-2 mt-3 flex items-center gap-3 border-t border-primary-foreground/25 pt-2.5 motion-safe:animate-rise">
      <i className="size-2 bg-primary-foreground motion-safe:animate-pulse" aria-hidden="true" />
      <span className="font-serif text-name tabular-nums" role="timer" aria-label="Time on the clock">
        {elapsed === null ? '…' : formatElapsed(elapsed)}
      </span>
      <Link
        href={`/projects/${projectId}/log?type=hours&timer=1`}
        className="ml-auto inline-flex min-h-11 items-center border border-primary-foreground px-4 text-label md:min-h-9"
      >
        Stop and log
      </Link>
      <button
        type="button"
        aria-label="Discard timer"
        title={discard.error ?? 'Discard timer'}
        disabled={discard.pending}
        onClick={() => discard.run(discardTimer)}
        className="-mr-2.5 flex size-11 items-center justify-center opacity-85 hover:opacity-100 md:size-9"
      >
        <X className="size-4" aria-hidden="true" />
      </button>
    </div>
  );
}

/** "Timing 0:42" on a project row, in that project's accent. */
export function TimingBadge({ projectId, color }: { projectId: string; color: string }) {
  const timer = useRunningTimer();
  const running = timer?.projectId === projectId ? timer : null;
  const elapsed = useElapsed(running?.startedAt);
  if (!running) return null;

  return (
    <span className="flex items-center gap-1.5 text-label tabular-nums" style={{ color }}>
      <i className="size-2 motion-safe:animate-pulse" style={{ background: color }} aria-hidden="true" />
      Timing {elapsed === null ? '' : formatElapsed(elapsed).replace(/:\d\d$/, '')}
    </span>
  );
}
