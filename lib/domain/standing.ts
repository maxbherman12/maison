import { getInvoiceStatus } from './invoices';
import { sumCents } from './money';
import type { Invoice } from './types';

/** Where a project's money stands. All three are integer cents. */
export interface ProjectBalance {
  /** Logged but not yet on an invoice. */
  outstandingCents: number;
  /** Invoiced and not yet paid, whether or not it has been sent. */
  awaitingCents: number;
  /** The part of `awaitingCents` that is past its due date. */
  overdueCents: number;
}

export type Standing =
  | { kind: 'ready'; amountCents: number; label: string; overdueCents: number }
  | { kind: 'awaiting'; amountCents: number; label: string; overdueCents: number }
  | { kind: 'paid'; label: string };

/**
 * The one thing to say about a project's money, most actionable first: work
 * to invoice, then invoices to collect, then nothing owed. Overdue rides along
 * with either headline, so it is never hidden behind work to invoice. The
 * client list and the project header both use it, so they cannot disagree.
 */
export function projectStanding(balance: ProjectBalance): Standing {
  if (balance.outstandingCents > 0) {
    return {
      kind: 'ready',
      amountCents: balance.outstandingCents,
      label: 'ready to invoice',
      overdueCents: balance.overdueCents,
    };
  }
  if (balance.awaitingCents > 0) {
    return {
      kind: 'awaiting',
      amountCents: balance.awaitingCents,
      label: 'awaiting payment',
      overdueCents: balance.overdueCents,
    };
  }
  return { kind: 'paid', label: 'All paid' };
}

/**
 * Awaiting and overdue totals from a project's invoices. The browser-side
 * twin of the SQL in `lib/services/projects.ts`; keep the two in step.
 */
export function invoiceBalance(
  invoices: readonly Pick<Invoice, 'totalCents' | 'sentAt' | 'dueAt' | 'paidAt'>[],
  now: Date = new Date()
): Pick<ProjectBalance, 'awaitingCents' | 'overdueCents'> {
  const unpaid = invoices.filter((invoice) => !invoice.paidAt);
  return {
    awaitingCents: sumCents(unpaid, (invoice) => invoice.totalCents),
    overdueCents: sumCents(
      unpaid.filter((invoice) => getInvoiceStatus(invoice, now) === 'Overdue'),
      (invoice) => invoice.totalCents
    ),
  };
}
