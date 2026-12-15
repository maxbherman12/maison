import 'server-only';
import type { MailMessage, Mailer } from './mailer';

export interface MailgunConfig {
  apiKey: string;
  /** The sending domain, e.g. `sandbox….mailgun.org` or a verified domain. */
  domain: string;
  /** The From header. Defaults to `Maison <maison@<domain>>`. */
  from: string;
  /** `https://api.eu.mailgun.net` for an account in the EU region. */
  apiUrl: string;
  /** Mailgun accepts and logs the message but never delivers it. */
  testMode?: boolean;
}

/** Read on first send, so a deployment without mail settings still boots. */
function configFromEnv(): MailgunConfig {
  const apiKey = process.env.MAILGUN_API_KEY;
  const domain = process.env.MAILGUN_DOMAIN;
  if (!apiKey || !domain) {
    throw new Error('MAILGUN_API_KEY and MAILGUN_DOMAIN are required for MAIL_DRIVER=mailgun');
  }
  return {
    apiKey,
    domain,
    from: process.env.MAIL_FROM || `Maison <maison@${domain}>`,
    apiUrl: (process.env.MAILGUN_API_URL || 'https://api.mailgun.net').replace(/\/$/, ''),
  };
}

/**
 * Sends through Mailgun's HTTP API. The free plan's sandbox domain needs no
 * domain of our own but only reaches its authorized recipients, which is
 * every designer's login email.
 */
export class MailgunMailer implements Mailer {
  private readonly config: MailgunConfig | undefined;

  constructor(config?: MailgunConfig) {
    this.config = config;
  }

  async send(message: MailMessage): Promise<void> {
    const { apiKey, domain, from, apiUrl, testMode } = this.config ?? configFromEnv();
    const body = new URLSearchParams({
      from,
      to: message.to,
      subject: message.subject,
      text: message.text,
      html: message.html,
    });
    if (testMode) body.set('o:testmode', 'yes');

    const response = await fetch(`${apiUrl}/v3/${encodeURIComponent(domain)}/messages`, {
      method: 'POST',
      headers: { Authorization: `Basic ${Buffer.from(`api:${apiKey}`).toString('base64')}` },
      body,
      signal: AbortSignal.timeout(15_000),
    });
    if (!response.ok) {
      const detail = (await response.text()).slice(0, 300);
      throw new Error(`Mailgun refused the message (${response.status}): ${detail}`);
    }
  }
}
