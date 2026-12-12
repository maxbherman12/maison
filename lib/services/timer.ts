import 'server-only';
import { and, eq } from 'drizzle-orm';
import { db } from '@/lib/db/client';
import { timers } from '@/lib/db/schema';
import type { RunningTimer } from '@/lib/domain/timer';
import { requireOwnedProject } from './scope';

/** The account's one running timer. */
export class TimerService {
  constructor(private readonly ownerId: string) {}

  async get(): Promise<RunningTimer | null> {
    const [timer] = await db
      .select({ projectId: timers.projectId, startedAt: timers.startedAt })
      .from(timers)
      .where(eq(timers.ownerId, this.ownerId))
      .limit(1);
    return timer ?? null;
  }

  /** Starts timing an active project, replacing any timer already running. */
  async start(projectId: string): Promise<void> {
    await requireOwnedProject(this.ownerId, projectId);
    const startedAt = new Date();
    await db
      .insert(timers)
      .values({ ownerId: this.ownerId, projectId, startedAt })
      .onConflictDoUpdate({ target: timers.ownerId, set: { projectId, startedAt } });
  }

  /** Stops the timer without logging anything. */
  async discard(): Promise<void> {
    await db.delete(timers).where(eq(timers.ownerId, this.ownerId));
  }

  /** Stops the timer if it is on this project: it was logged, or the project archived. */
  async clearFor(projectId: string): Promise<void> {
    await db
      .delete(timers)
      .where(and(eq(timers.ownerId, this.ownerId), eq(timers.projectId, projectId)));
  }
}
