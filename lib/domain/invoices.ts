import type { Invoice } from './types';

export type InvoiceStatus = 'Issued' | 'Sent' | 'Paid' | 'Overdue';

/** What the designer reads for each status. "Issued" alone does not say it is unsent. */
export const INVOICE_STATUS_LABELS: Record<InvoiceStatus, string> = {
  Issued: 'Not sent',
  Sent: 'Sent',
  Paid: 'Paid',
  Overdue: 'Overdue',
};

/** Lifecycle status, derived from timestamps so it can never disagree with them. */
export function getInvoiceStatus(
  invoice: Pick<Invoice, 'sentAt' | 'dueAt' | 'paidAt'>,
  now: Date = new Date()
): InvoiceStatus {
  if (invoice.paidAt) return 'Paid';
  if (!invoice.sentAt) return 'Issued';
  if (invoice.dueAt && invoice.dueAt.getTime() < now.getTime()) return 'Overdue';
  return 'Sent';
}

export function formatInvoiceNumber(number: number): string {
  return `#${number}`;
}

/** The file name an invoice PDF is downloaded and shared under. */
export function invoicePdfFilename(number: number): string {
  return `invoice-${number}.pdf`;
}
