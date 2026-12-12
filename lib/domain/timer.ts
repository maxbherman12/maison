/** The account's running timer as the UI sees it. */
export interface RunningTimer {
  projectId: string;
  startedAt: Date;
}

const QUARTER_HOUR_MS = 15 * 60 * 1000;

/**
 * Hours to log for a timer: elapsed time rounded up to the quarter hour, and
 * at least a quarter.
 */
export function timerHours(startedAt: Date, now: Date): number {
  const quarters = Math.ceil((now.getTime() - startedAt.getTime()) / QUARTER_HOUR_MS);
  return Math.max(1, quarters) / 4;
}

/** Elapsed time as `H:MM:SS`. */
export function formatElapsed(ms: number): string {
  const seconds = Math.max(0, Math.floor(ms / 1000));
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${Math.floor(seconds / 3600)}:${pad(Math.floor(seconds / 60) % 60)}:${pad(seconds % 60)}`;
}
