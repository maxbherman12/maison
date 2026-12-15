import 'server-only';
import nodemailer, { type Transporter } from 'nodemailer';
import type { MailMessage, Mailer } from './mailer';

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is required for MAIL_DRIVER=smtp`);
  return value;
}

/**
 * Sends through any SMTP server (Gmail with an app password, Resend, …) when
 * `MAIL_DRIVER=smtp`. Production uses Mailgun's API instead.
 */
export class SmtpMailer implements Mailer {
  private transporter: Transporter | null = null;

  /** Built on first send, so a deployment without mail settings still boots. */
  private transport(): Transporter {
    if (!this.transporter) {
      const port = Number(process.env.SMTP_PORT ?? 465);
      this.transporter = nodemailer.createTransport({
        host: required('SMTP_HOST'),
        port,
        secure: port === 465,
        auth: { user: required('SMTP_USER'), pass: required('SMTP_PASS') },
      });
    }
    return this.transporter;
  }

  async send(message: MailMessage): Promise<void> {
    await this.transport().sendMail({ from: required('MAIL_FROM'), ...message });
  }
}
