import type { BillableItem, BillableKind } from './billing';
import { formatShortDate } from './dates';
import { formatMarkup } from './pricing';

/**
 * One printed line of an invoice. The draft, the invoice page, and the PDF all
 * render these, through `invoiceSections`, so they group and label lines alike.
 */
export interface InvoiceLine {
  id: string;
  kind: BillableKind;
  title: string;
  amountCents: number;
  /** The work's date (`YYYY-MM-DD`) on time and charge lines. */
  date: string | null;
  /** The trade fee on furniture lines, in basis points. */
  markupBps: number | null;
}

export type InvoiceSectionKey = 'services' | 'furnishings';

export interface InvoiceSection {
  key: InvoiceSectionKey;
  title: string;
  /** Its three column headings, in order. */
  columns: readonly [string, string, string];
  lines: InvoiceLine[];
}

const SECTION_HEADINGS = {
  services: { title: 'Design services', columns: ['Date', 'Description', 'Amount'] },
  furnishings: { title: 'Furnishings', columns: ['Piece', 'Trade fee', 'Amount'] },
} as const;

/**
 * Time and flat charges as design services, then furniture as furnishings,
 * each in the order given. Empty sections are left out.
 */
export function invoiceSections(lines: readonly InvoiceLine[]): InvoiceSection[] {
  const groups: Record<InvoiceSectionKey, InvoiceLine[]> = { services: [], furnishings: [] };
  for (const line of lines) {
    groups[line.kind === 'furniture' ? 'furnishings' : 'services'].push(line);
  }

  return (['services', 'furnishings'] as const).flatMap((key) =>
    groups[key].length > 0 ? [{ key, ...SECTION_HEADINGS[key], lines: groups[key] }] : []
  );
}

/** "Nov 4", or empty when the line has no date. */
export function lineDate(line: Pick<InvoiceLine, 'date'>): string {
  return line.date ? formatShortDate(line.date) : '';
}

/** "25%", or empty when the piece has no markup to show. */
export function lineTradeFee(line: Pick<InvoiceLine, 'markupBps'>): string {
  return line.markupBps === null ? '' : formatMarkup(line.markupBps);
}

/** A pending billable as it would print. */
export function billableLine(item: BillableItem): InvoiceLine {
  return {
    id: item.id,
    kind: item.kind,
    title: item.title,
    amountCents: item.amountCents,
    date: item.kind === 'furniture' ? null : item.date,
    markupBps: item.kind === 'furniture' ? item.markupBps : null,
  };
}
