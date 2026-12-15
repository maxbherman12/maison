import { formatMoney } from './money';
import type { Notification } from './notifications';

export interface DigestEmail {
  subject: string;
  text: string;
  html: string;
}

const INK = '#16171a';
const MUTED = '#55565a';
const RED = '#c8321f';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function plural(count: number, word: string): string {
  return `${count} ${word}${count === 1 ? '' : 's'}`;
}

/**
 * The daily email: the alerts that are new since the last one, and how many
 * others are still open. Ink only, with red for overdue, like the app.
 */
export function digestEmail({
  name,
  fresh,
  openCount,
  origin,
}: {
  name: string;
  /** Alerts not emailed before. Never empty: no news means no email. */
  fresh: Notification[];
  /** Every open alert, fresh ones included. */
  openCount: number;
  origin: string;
}): DigestEmail {
  const overdue = fresh.filter((n) => n.kind === 'invoice-overdue');
  const overdueCents = overdue.reduce((sum, n) => sum + n.amountCents, 0);
  const subject = overdue.length
    ? `${plural(overdue.length, 'invoice')} overdue (${formatMoney(overdueCents)})`
    : `${plural(fresh.length, 'project')} ready to invoice`;

  const others = openCount - fresh.length;
  const othersLine =
    others > 0 ? `${plural(others, 'other alert')} still open in Maison.` : '';
  const settingsUrl = `${origin}/settings?tab=alerts`;
  const greeting = name ? `Hi ${name.split(' ')[0]},` : 'Hi,';

  const text = [
    greeting,
    '',
    'Here is what needs you in Maison:',
    '',
    ...fresh.flatMap((n) => [`- ${n.title}`, `  ${n.detail}`, `  ${origin}${n.href}`, '']),
    othersLine,
    '',
    `Change or turn off these emails: ${settingsUrl}`,
  ]
    .filter((line, index, lines) => line !== '' || lines[index - 1] !== '')
    .join('\n');

  const rows = fresh
    .map(
      (n) => `
      <tr><td style="padding:14px 0;border-top:1px solid #e4e4e0">
        <span style="display:inline-block;width:8px;height:8px;margin-right:8px;background:${
          n.kind === 'invoice-overdue' ? RED : INK
        }"></span>
        <a href="${escapeHtml(origin + n.href)}" style="color:${INK};font-size:16px;text-decoration:none">${escapeHtml(n.title)}</a>
        <div style="margin:4px 0 0 16px;color:${MUTED};font-size:13px">${escapeHtml(n.detail)}</div>
      </td></tr>`
    )
    .join('');

  const html = `<!doctype html>
<html><body style="margin:0;padding:24px;background:#ffffff;font-family:Helvetica,Arial,sans-serif;color:${INK}">
  <div style="max-width:520px;margin:0 auto">
    <div style="font-family:Georgia,serif;font-size:24px">Maison</div>
    <p style="margin:24px 0 8px;font-size:15px">${escapeHtml(greeting)} here is what needs you:</p>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-bottom:1px solid #e4e4e0">${rows}</table>
    ${othersLine ? `<p style="margin:16px 0 0;color:${MUTED};font-size:13px">${escapeHtml(othersLine)}</p>` : ''}
    <p style="margin:32px 0 0;color:${MUTED};font-size:12px"><a href="${escapeHtml(settingsUrl)}" style="color:${MUTED}">Change or turn off these emails</a></p>
  </div>
</body></html>`;

  return { subject, text, html };
}
