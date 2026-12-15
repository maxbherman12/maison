const dateFormatter = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  timeZone: 'UTC',
});

const shortDateFormatter = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
});

/** "Dec 14": a `YYYY-MM-DD` date close enough that the year goes without saying. */
export function formatShortDate(value: string): string {
  return shortDateFormatter.format(new Date(value));
}

/**
 * Formats timestamps and plain `YYYY-MM-DD` dates in UTC, so server-rendered
 * and hydrated markup always match and a calendar date never shifts by a day.
 */
export function formatDate(value: string | Date | null): string {
  if (!value) return '—';

  const date = typeof value === 'string' ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return '—';

  return dateFormatter.format(date);
}

/** A moment's calendar date where the person is, as `YYYY-MM-DD`. */
export function localDate(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

/** Today's calendar date where the person is, as `YYYY-MM-DD`. */
export function todayLocal(): string {
  return localDate(new Date());
}

export function addDays(date: Date, days: number): Date {
  const next = new Date(date);
  next.setUTCDate(next.getUTCDate() + days);
  return next;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** Whole days from `from` to `to`, rounded down. Negative if `to` is earlier. */
export function daysBetween(from: Date, to: Date): number {
  return Math.floor((to.getTime() - from.getTime()) / DAY_MS);
}
