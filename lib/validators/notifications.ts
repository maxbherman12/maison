import { z } from 'zod';
import { isNotificationKey } from '@/lib/domain/notifications';

export const NotificationKeySchema = z
  .string()
  .refine(isNotificationKey, 'That alert no longer exists');
