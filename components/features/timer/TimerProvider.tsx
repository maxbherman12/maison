'use client';

import { createContext, useContext, useSyncExternalStore, type ReactNode } from 'react';
import type { RunningTimer } from '@/lib/domain/timer';

const TimerContext = createContext<RunningTimer | null>(null);

/** Shares the account's running timer, loaded once by the app layout. */
export function TimerProvider({
  timer,
  children,
}: {
  timer: RunningTimer | null;
  children: ReactNode;
}) {
  return <TimerContext value={timer}>{children}</TimerContext>;
}

/** The running timer, or null. */
export function useRunningTimer(): RunningTimer | null {
  return useContext(TimerContext);
}

// One shared second-by-second clock for every elapsed readout on the page.
const listeners = new Set<() => void>();
let interval: ReturnType<typeof setInterval> | undefined;

function subscribe(listener: () => void) {
  listeners.add(listener);
  interval ??= setInterval(() => listeners.forEach((notify) => notify()), 1000);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      clearInterval(interval);
      interval = undefined;
    }
  };
}

const currentSecond = () => Math.floor(Date.now() / 1000) * 1000;

/**
 * Milliseconds since `startedAt`, ticking every second. Null while rendering
 * on the server, so the markup never disagrees with the hydrated clock.
 */
export function useElapsed(startedAt: Date | undefined): number | null {
  const now = useSyncExternalStore(subscribe, currentSecond, () => null);
  return startedAt && now !== null ? now - startedAt.getTime() : null;
}
