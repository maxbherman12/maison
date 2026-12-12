'use server';

import { IdSchema } from '@/lib/validators/fields';
import type { ActionResult } from './result';
import { runAction } from './run-action';

export async function startTimer(projectId: unknown): Promise<ActionResult> {
  return runAction(({ timer }) => timer.start(IdSchema.parse(projectId)));
}

export async function discardTimer(): Promise<ActionResult> {
  return runAction(({ timer }) => timer.discard());
}
