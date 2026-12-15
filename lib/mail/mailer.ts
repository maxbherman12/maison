/**
 * The outgoing-mail contract. Implementations live in `mailgun.ts`
 * (production), `smtp.ts` (any SMTP server), and `local.ts` (development). Mail goes only to the designer, never to a
 * client: invoices still leave through the designer's own apps.
 */
export interface MailMessage {
  to: string;
  subject: string;
  text: string;
  html: string;
}

export interface Mailer {
  send(message: MailMessage): Promise<void>;
}
