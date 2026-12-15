import 'server-only';
import { LocalMailer } from './local';
import { MailgunMailer } from './mailgun';
import type { Mailer } from './mailer';
import { SmtpMailer } from './smtp';

/**
 * Selects the mail backend. Like blob storage, the default is the real one,
 * so a production deployment never silently writes mail to its filesystem.
 *
 * Production uses Mailgun (the default). `smtp` sends through any SMTP server
 * instead. Set `MAIL_DRIVER=local` in `.env.local` to write mail to `.data/mail`.
 */
export function createMailer(): Mailer {
  const driver = process.env.MAIL_DRIVER ?? 'mailgun';

  switch (driver) {
    case 'mailgun':
      return new MailgunMailer();
    case 'smtp':
      return new SmtpMailer();
    case 'local':
      return new LocalMailer();
    default:
      throw new Error(`Unknown MAIL_DRIVER: ${driver}`);
  }
}

export type { MailMessage, Mailer } from './mailer';
