import 'server-only';
import { digestEmail } from '@/lib/domain/notification-digest';
import { createMailer } from '@/lib/mail';
import { forEachAccount } from '@/lib/services';

/** Where links in the email point: the production origin. */
function appOrigin(): string {
  if (process.env.BETTER_AUTH_URL) return process.env.BETTER_AUTH_URL.replace(/\/$/, '');
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  }
  return 'http://localhost:3000';
}

export interface DigestRun {
  sent: number;
  failed: number;
}

/**
 * Emails each account that opted in the alerts it has not been emailed
 * about. Keys are claimed before sending, so overlapping runs cannot send the
 * same alert twice, and released if the send fails so tomorrow retries them.
 */
export async function sendDigests(now: Date = new Date()): Promise<DigestRun> {
  const mailer = createMailer();
  const origin = appOrigin();
  let sent = 0;

  const { failed } = await forEachAccount(async ({ settings, notifications }, account) => {
    if (!(await settings.get()).emailDigest) return;

    const open = await notifications.list(now);
    const claimed = new Set(
      await notifications.claimUndelivered('email', open.map((n) => n.key))
    );
    if (claimed.size === 0) return;

    const fresh = open.filter((n) => claimed.has(n.key));
    try {
      await mailer.send({
        to: account.email,
        ...digestEmail({ name: account.name, fresh, openCount: open.length, origin }),
      });
      sent += 1;
    } catch (error) {
      await notifications.releaseDeliveries('email', [...claimed]);
      throw error;
    }
  });

  return { sent, failed };
}
