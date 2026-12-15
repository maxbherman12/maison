import { sumCents } from './money';
import type { Paint } from './paints';

export interface PaidInvoice {
  projectId: string;
  client: string;
  paint: Paint;
  totalCents: number;
  /** Client price minus trade across the invoice's furniture lines. */
  productProfitCents: number;
  /** Hours and charges: everything that is not furniture. */
  feesCents: number;
  paidAt: Date;
}

export interface EarningsByClient {
  projectId: string;
  client: string;
  paint: Paint;
  totalCents: number;
  feesCents: number;
  productProfitCents: number;
}

export interface EarningsMonth {
  key: string;
  label: string;
  totalCents: number;
  productProfitCents: number;
  feesCents: number;
  clients: EarningsByClient[];
}

const monthLabel = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  timeZone: 'UTC',
});

function monthKey(date: Date): string {
  return date.toISOString().slice(0, 7);
}

/** How far back Earnings looks. */
export const EARNINGS_RANGES = {
  '6m': 'Last 6 months',
  '12m': 'Last 12 months',
  ytd: 'This year',
} as const;

export type EarningsRange = keyof typeof EARNINGS_RANGES;

export function parseEarningsRange(value: unknown): EarningsRange {
  return typeof value === 'string' && value in EARNINGS_RANGES
    ? (value as EarningsRange)
    : '6m';
}

/** The number of months a range covers, ending with the current month. */
export function rangeMonthCount(range: EarningsRange, now: Date): number {
  switch (range) {
    case '6m':
      return 6;
    case '12m':
      return 12;
    case 'ytd':
      return now.getUTCMonth() + 1;
  }
}

/** The months to sum and the best one, for the insights under the chart. */
export function earningsInsights(months: readonly EarningsMonth[]): {
  best: EarningsMonth | null;
  averageCents: number;
} {
  const best = months.reduce<EarningsMonth | null>(
    (top, month) => (month.totalCents > (top?.totalCents ?? 0) ? month : top),
    null
  );
  const averageCents =
    months.length === 0
      ? 0
      : Math.round(sumCents(months, (month) => month.totalCents) / months.length);
  return { best, averageCents };
}

/** The first moment of the month `count - 1` months before `now`, in UTC. */
export function earningsWindowStart(now: Date, count: number): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - count + 1, 1));
}

/** Adds up clients across any set of invoices or months, largest first. */
export function totalByClient(
  rows: readonly EarningsByClient[]
): EarningsByClient[] {
  const clients = new Map<string, EarningsByClient>();

  for (const row of rows) {
    const existing = clients.get(row.projectId);
    if (existing) {
      existing.totalCents += row.totalCents;
      existing.feesCents += row.feesCents;
      existing.productProfitCents += row.productProfitCents;
    } else
      clients.set(row.projectId, {
        projectId: row.projectId,
        client: row.client,
        paint: row.paint,
        totalCents: row.totalCents,
        feesCents: row.feesCents,
        productProfitCents: row.productProfitCents,
      });
  }

  return [...clients.values()].sort((a, b) => b.totalCents - a.totalCents);
}

/** One entry per month, oldest first, including months with nothing paid. */
export function buildEarningsMonths(
  paid: readonly PaidInvoice[],
  now: Date,
  count: number
): EarningsMonth[] {
  const start = earningsWindowStart(now, count);

  return Array.from({ length: count }, (_, index) => {
    const month = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + index, 1));
    const key = monthKey(month);
    const inMonth = paid.filter((invoice) => monthKey(invoice.paidAt) === key);

    return {
      key,
      label: monthLabel.format(month),
      totalCents: sumCents(inMonth, (invoice) => invoice.totalCents),
      productProfitCents: sumCents(inMonth, (invoice) => invoice.productProfitCents),
      feesCents: sumCents(inMonth, (invoice) => invoice.feesCents),
      clients: totalByClient(inMonth),
    };
  });
}
