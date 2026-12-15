'use server';

import { AppError } from '@/lib/errors';
import { IdSchema } from '@/lib/validators/fields';
import {
  FurnitureDeliverySchema,
  FurnitureSchema,
  FurnitureStatusSchema,
} from '@/lib/validators/furniture';
import type { ActionResult } from './result';
import { runAction } from './run-action';

export async function addFurniture(
  projectId: unknown,
  input: unknown
): Promise<ActionResult<{ id: string }>> {
  return runAction(({ furniture }) =>
    furniture.add(IdSchema.parse(projectId), FurnitureSchema.parse(input))
  );
}

export async function updateFurniture(
  id: unknown,
  input: unknown
): Promise<ActionResult> {
  return runAction(({ furniture }) =>
    furniture.update(IdSchema.parse(id), FurnitureSchema.parse(input))
  );
}

export async function moveFurniture(
  id: unknown,
  status: unknown
): Promise<ActionResult> {
  return runAction(({ furniture }) =>
    furniture.move(IdSchema.parse(id), FurnitureStatusSchema.parse(status))
  );
}

/** Status, room, and expected delivery: the parts of an invoiced piece that still change. */
export async function updateFurnitureDelivery(
  id: unknown,
  input: unknown
): Promise<ActionResult> {
  return runAction(({ furniture }) =>
    furniture.updateDelivery(IdSchema.parse(id), FurnitureDeliverySchema.parse(input))
  );
}

export async function deleteFurniture(id: unknown): Promise<ActionResult> {
  return runAction(({ furniture }) => furniture.delete(IdSchema.parse(id)));
}

/** `photo` is a JPEG the browser has already resized (see `resizePhoto`). */
export async function setFurniturePhoto(
  id: unknown,
  form: FormData
): Promise<ActionResult> {
  return runAction(async ({ furniture }) => {
    const photo = form.get('photo');
    if (!(photo instanceof Blob)) throw new AppError('Choose a photo first.', 400);
    await furniture.setPhoto(IdSchema.parse(id), new Uint8Array(await photo.arrayBuffer()));
  });
}

export async function removeFurniturePhoto(id: unknown): Promise<ActionResult> {
  return runAction(({ furniture }) => furniture.removePhoto(IdSchema.parse(id)));
}
