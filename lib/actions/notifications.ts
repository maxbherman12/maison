'use server';

import { NotificationKeySchema } from '@/lib/validators/notifications';
import type { ActionResult } from './result';
import { runAction } from './run-action';

export async function dismissNotification(key: unknown): Promise<ActionResult> {
  return runAction(({ notifications }) =>
    notifications.dismiss(NotificationKeySchema.parse(key))
  );
}
