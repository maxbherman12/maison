import { daysBetween, formatDate } from './dates';
import { formatInvoiceNumber } from './invoices';
import { formatMoney } from './money';
import type { Paint } from './paints';
import type { AccountSettings } from './types';

/**
 * Alerts are derived on read from the account's own data, never stored. Only
 * dismissals and deliveries are kept, under each alert's `key`, which encodes
 * the state that raised it so a change of state brings the alert back.
 *
 * Everything here is pure, so the in-app bell and the daily digest agree.
 */

/** Places an alert is delivered outside the app. */
export const NOTIFICATION_CHANNELS = ['email'] as const;
export type NotificationChannel = (typeof NOTIFICATION_CHANNELS)[number];

export type NotificationKind = 'invoice-overdue' | 'unbilled';

export interface Notification {
  key: string;
  kind: NotificationKind;
  projectId: string;
  paint: Paint;
  title: string;
  detail: string;
  amountCents: number;
  /** App-relative link to where the designer acts on it. */
  href: string;
  /** Whole days the condition has held. */
  days: number;
}

/** A sent, unpaid invoice past its due date. */
export interface OverdueInvoiceFact {
  invoiceId: string;
  number: number;
  projectId: string;
  client: string;
  paint: Paint;
  totalCents: number;
  dueAt: Date;
}

/** An active project with work waiting to be invoiced. */
export interface UnbilledProjectFact {
  projectId: string;
  client: string;
  paint: Paint;
  outstandingCents: number;
  /** When the oldest uninvoiced item was logged. */
  oldestPendingAt: Date;
  lastInvoiceId: string | null;
  lastInvoiceAt: Date | null;
}

type RuleSettings = Pick<
  AccountSettings,
  'overdueAlerts' | 'unbilledAlerts' | 'unbilledAfterDays'
>;

const KEY_PATTERN =
  /^(invoice-overdue:[0-9a-f-]{36}:\d{4}-\d{2}-\d{2}T[\d:.]+Z|unbilled:[0-9a-f-]{36}:([0-9a-f-]{36}|never))$/;

/** Whether a string has the shape of an alert key. */
export function isNotificationKey(value: string): boolean {
  return KEY_PATTERN.test(value);
}

function plural(count: number, word: string): string {
  return `${count} ${word}${count === 1 ? '' : 's'}`;
}

function overdueNotification(fact: OverdueInvoiceFact, now: Date): Notification {
  const days = Math.max(daysBetween(fact.dueAt, now), 0);
  return {
    key: `invoice-overdue:${fact.invoiceId}:${fact.dueAt.toISOString()}`,
    kind: 'invoice-overdue',
    projectId: fact.projectId,
    paint: fact.paint,
    title: `Invoice ${formatInvoiceNumber(fact.number)} for ${fact.client} is ${
      days === 0 ? 'due today' : `${plural(days, 'day')} overdue`
    }`,
    detail: `${formatMoney(fact.totalCents)} unpaid. Was due ${formatDate(fact.dueAt)}.`,
    amountCents: fact.totalCents,
    href: `/projects/${fact.projectId}/invoices/${fact.invoiceId}`,
    days,
  };
}

/**
 * How long billable work has waited since the designer last billed: from the
 * later of the oldest pending item and the last invoice.
 */
function unbilledSince(fact: UnbilledProjectFact): Date {
  if (fact.lastInvoiceAt && fact.lastInvoiceAt > fact.oldestPendingAt) {
    return fact.lastInvoiceAt;
  }
  return fact.oldestPendingAt;
}

function unbilledNotification(fact: UnbilledProjectFact, days: number): Notification {
  return {
    key: `unbilled:${fact.projectId}:${fact.lastInvoiceId ?? 'never'}`,
    kind: 'unbilled',
    projectId: fact.projectId,
    paint: fact.paint,
    title: `${fact.client} has ${formatMoney(fact.outstandingCents)} unbilled`,
    detail: fact.lastInvoiceAt
      ? `Last invoice: ${formatDate(fact.lastInvoiceAt)}.`
      : `Never invoiced. Oldest work is ${plural(days, 'day')} old.`,
    amountCents: fact.outstandingCents,
    href: `/projects/${fact.projectId}/invoices/new`,
    days,
  };
}

/**
 * The account's current alerts, overdue invoices first, then the oldest
 * first. Rules switched off in settings produce nothing.
 */
export function buildNotifications({
  overdue,
  unbilled,
  settings,
  now = new Date(),
}: {
  overdue: OverdueInvoiceFact[];
  unbilled: UnbilledProjectFact[];
  settings: RuleSettings;
  now?: Date;
}): Notification[] {
  const overdueAlerts = settings.overdueAlerts
    ? overdue.map((fact) => overdueNotification(fact, now))
    : [];

  const unbilledAlerts = settings.unbilledAlerts
    ? unbilled.flatMap((fact) => {
        if (fact.outstandingCents <= 0) return [];
        const days = daysBetween(unbilledSince(fact), now);
        return days >= settings.unbilledAfterDays
          ? [unbilledNotification(fact, days)]
          : [];
      })
    : [];

  const byAge = (a: Notification, b: Notification) => b.days - a.days;
  return [...overdueAlerts.sort(byAge), ...unbilledAlerts.sort(byAge)];
}
