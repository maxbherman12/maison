import { formatMoney, formatMoneyWhole, sumCents } from './money';
import type { Charge, FurnitureItem, Invoice } from './types';

/** "9.5 hours · $1,727.50" for the time and charges waiting to be invoiced. */
export function timeSummary(charges: readonly Charge[]): string | null {
  const pending = charges.filter((charge) => charge.invoiceId === null);
  if (pending.length === 0) return null;

  const hours = pending.reduce((total, charge) => total + (charge.hours ?? 0), 0);
  const amount = formatMoney(sumCents(pending, (charge) => charge.amountCents));
  if (hours === 0) return `${amount} in charges`;
  const rounded = Math.round(hours * 100) / 100;
  return `${rounded} ${rounded === 1 ? 'hour' : 'hours'} · ${amount}`;
}

/** "1 of 4 delivered". */
export function furnitureSummary(furniture: readonly FurnitureItem[]): string | null {
  if (furniture.length === 0) return null;
  const delivered = furniture.filter((item) => item.status === 'Delivered').length;
  return `${delivered} of ${furniture.length} delivered`;
}

/** "$11,075 billed · $4,200 paid". */
export function invoiceSummary(invoices: readonly Invoice[]): string | null {
  if (invoices.length === 0) return null;
  const billed = sumCents(invoices, (invoice) => invoice.totalCents);
  const paid = sumCents(
    invoices.filter((invoice) => invoice.paidAt),
    (invoice) => invoice.totalCents
  );
  return `${formatMoneyWhole(billed)} billed · ${formatMoneyWhole(paid)} paid`;
}
