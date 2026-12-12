'use server';

import {
  EditHoursSchema,
  FlatChargeSchema,
  LogHoursSchema,
} from '@/lib/validators/charges';
import { z } from 'zod';
import { IdSchema } from '@/lib/validators/fields';
import type { ActionResult } from './result';
import { runAction } from './run-action';

/** Logs time. `fromTimer` also stops the project's timer, which the hours came from. */
export async function logHours(
  projectId: unknown,
  input: unknown,
  fromTimer: unknown = false
): Promise<ActionResult<{ id: string }>> {
  return runAction(async ({ charges, timer }) => {
    const id = IdSchema.parse(projectId);
    const charge = await charges.logHours(id, LogHoursSchema.parse(input));
    if (z.boolean().parse(fromTimer)) await timer.clearFor(id);
    return charge;
  });
}

export async function addFlatCharge(
  projectId: unknown,
  input: unknown
): Promise<ActionResult<{ id: string }>> {
  return runAction(({ charges }) =>
    charges.addFlat(IdSchema.parse(projectId), FlatChargeSchema.parse(input))
  );
}

export async function updateHours(
  id: unknown,
  input: unknown
): Promise<ActionResult> {
  return runAction(({ charges }) =>
    charges.update(IdSchema.parse(id), EditHoursSchema.parse(input))
  );
}

export async function updateFlatCharge(
  id: unknown,
  input: unknown
): Promise<ActionResult> {
  return runAction(({ charges }) =>
    charges.update(IdSchema.parse(id), FlatChargeSchema.parse(input))
  );
}

export async function deleteCharge(id: unknown): Promise<ActionResult> {
  return runAction(({ charges }) => charges.delete(IdSchema.parse(id)));
}
