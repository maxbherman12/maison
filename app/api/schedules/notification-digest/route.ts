import { metric } from '@vercel/functions';
import { handleSchedule } from '@vercel/schedules';
import { sendDigests } from '@/lib/notifications/digest';

/**
 * The daily alerts email. A private schedule target (see `vercel.json`): only
 * Vercel's scheduler can invoke it, so it carries no secret of its own.
 * Deliveries are claimed per alert, so a repeated run sends nothing new.
 */
export const POST = handleSchedule(async ({ executionId, scheduledAt }) => {
  const started = Date.now();
  const { sent, failed } = await sendDigests();

  metric('notification_digest.sent', sent);
  metric('notification_digest.failed_accounts', failed);
  metric('notification_digest.duration_ms', Date.now() - started);
  console.info(
    `[digest] ${executionId} for ${scheduledAt.toISOString()}: sent ${sent}, failed ${failed}`
  );

  if (failed > 0) throw new Error(`Digest failed for ${failed} account(s)`);
});
