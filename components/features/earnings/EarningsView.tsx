'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Download } from 'lucide-react';
import {
  earningsInsights,
  totalByClient,
  type EarningsByClient,
  type EarningsMonth,
  type EarningsRange,
} from '@/lib/domain/earnings';
import { formatMoneyWhole, sumCents } from '@/lib/domain/money';
import { PAINTS } from '@/lib/domain/paints';
import { cn } from '@/lib/utils';
import { CountUp } from '@/components/ui/count-up';
import { EmptyState } from '@/components/ui/empty-state';

/** Short labels for the range switch; the long ones are for hover and screen readers. */
const RANGE_LINKS: { range: EarningsRange; label: string; title: string }[] = [
  { range: '6m', label: '6 mo', title: 'Last 6 months' },
  { range: '12m', label: '12 mo', title: 'Last 12 months' },
  { range: 'ytd', label: 'Year', title: 'This year' },
];

/** One project's part of a month, or nothing. */
function clientIn(month: EarningsMonth, projectId: string): EarningsByClient | undefined {
  return month.clients.find((client) => client.projectId === projectId);
}

/**
 * Money received by month and by project, plus what is still owed today.
 * Each month's bar is stacked in its clients' paints. Tap a month to focus on
 * it, or a project to pick its paint out of every bar; the two combine.
 */
export function EarningsView({
  range,
  months,
  awaitingCents,
  overdueCents,
}: {
  range: EarningsRange;
  months: EarningsMonth[];
  /** Invoiced and unpaid across every project, as of now. */
  awaitingCents: number;
  /** The part of `awaitingCents` past its due date. */
  overdueCents: number;
}) {
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [projectId, setProjectId] = useState<string | null>(null);

  const shown = months.filter((month) => !selectedKey || month.key === selectedKey);
  // The rows being summed: every client in the shown months, or just one.
  const rows = shown
    .flatMap((month) => month.clients)
    .filter((row) => !projectId || row.projectId === projectId);
  const total = sumCents(rows, (row) => row.totalCents);
  const fees = sumCents(rows, (row) => row.feesCents);
  const productProfit = sumCents(rows, (row) => row.productProfitCents);
  const clients = totalByClient(shown.flatMap((month) => month.clients));
  const focused = projectId
    ? totalByClient(months.flatMap((month) => month.clients)).find(
        (client) => client.projectId === projectId
      )
    : undefined;

  // Insights follow the chosen project, across the whole range.
  const series = months.map((month) =>
    projectId ? { ...month, totalCents: clientIn(month, projectId)?.totalCents ?? 0 } : month
  );
  const { best, averageCents } = earningsInsights(series);

  const peak = Math.max(...months.map((month) => month.totalCents));
  // Labels name the chosen project's share when one is focused.
  const seriesPeak = Math.max(...series.map((month) => month.totalCents));
  const latest = months[months.length - 1].key;
  const showsValue = (month: EarningsMonth) =>
    month.totalCents > 0 &&
    (selectedKey
      ? month.key === selectedKey
      : month.totalCents === seriesPeak || month.key === latest);

  const period = selectedKey
    ? `in ${shown[0].label}`
    : `${months[0].label} to ${months[months.length - 1].label}`;
  const heading = focused ? `From ${focused.client}, ${period}` : `Received, ${period}`;

  return (
    <div className="grid min-h-0 flex-1 grid-rows-[auto_minmax(0,1fr)] md:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)] md:grid-rows-[minmax(0,1fr)]">
      <section className="px-6 pt-1.5 md:overflow-y-auto md:p-8">
        <div className="flex items-baseline justify-between gap-4">
          <p className="min-w-0 truncate text-label text-muted-foreground">{heading}</p>
          <nav aria-label="Range" className="flex shrink-0 gap-3.5 text-label">
            {RANGE_LINKS.map((link) => (
              <Link
                key={link.range}
                href={`/earnings?range=${link.range}`}
                replace
                scroll={false}
                title={link.title}
                aria-current={link.range === range ? 'page' : undefined}
                className={cn(
                  'inline-flex min-h-8 items-center border-b-2 max-md:min-h-11',
                  link.range === range
                    ? 'border-foreground text-foreground'
                    : 'border-transparent text-muted-foreground hover:text-foreground'
                )}
              >
                {link.label}
              </Link>
            ))}
          </nav>
        </div>
        <CountUp
          value={total}
          format={formatMoneyWhole}
          className="block font-serif text-amount tabular-nums"
        />
        <p className="text-label text-muted-foreground tabular-nums">
          Fees {formatMoneyWhole(fees)} · Product profit {formatMoneyWhole(productProfit)}
        </p>
        {awaitingCents > 0 && !projectId && (
          <p className="text-label tabular-nums">
            {formatMoneyWhole(awaitingCents)} awaiting payment
            {overdueCents > 0 && (
              <span className="text-destructive">
                {' '}· {formatMoneyWhole(overdueCents)} overdue
              </span>
            )}
          </p>
        )}

        <div
          role="group"
          aria-label="Money received each month"
          className="mt-1.5 grid items-end gap-1.5 md:mt-7 md:gap-4"
          style={{ gridTemplateColumns: `repeat(${months.length}, minmax(0, 1fr))` }}
        >
          {months.map((month, index) => (
            <button
              key={month.key}
              type="button"
              aria-pressed={month.key === selectedKey}
              aria-label={`${month.label}: ${formatMoneyWhole(month.totalCents)}`}
              title={`${month.label}: ${formatMoneyWhole(month.totalCents)}`}
              onClick={() => setSelectedKey(month.key === selectedKey ? null : month.key)}
              className={cn(
                'flex min-h-11 min-w-0 flex-col items-center gap-1 transition-opacity',
                selectedKey && month.key !== selectedKey && 'opacity-30'
              )}
            >
              <span className="flex h-[136px] w-full flex-col items-center justify-end gap-1 md:h-[232px]">
                <span className="text-label whitespace-nowrap tabular-nums">
                  {showsValue(series[index]) ? formatMoneyWhole(series[index].totalCents) : ' '}
                </span>
                {month.totalCents > 0 ? (
                  <MonthBar month={month} peak={peak} index={index} projectId={projectId} />
                ) : (
                  // Nothing received: a baseline, so it never reads as a small amount.
                  <span className="block w-full max-w-7 border-b border-foreground md:max-w-11" />
                )}
              </span>
              <span className="text-label text-muted-foreground">{month.label}</span>
            </button>
          ))}
        </div>

        <Insights
          best={best}
          averageCents={averageCents}
          feesCents={fees}
          productProfitCents={productProfit}
        />
      </section>

      <section className="flex min-h-0 flex-col px-6 pt-2.5 md:border-l md:border-border md:p-8">
        <div className="flex shrink-0 justify-between pb-1 text-label text-muted-foreground">
          <h2 className="font-medium text-foreground">By project</h2>
          <span className="md:hidden">Tap a month or project</span>
        </div>

        {clients.length === 0 ? (
          <EmptyState art="earnings">
            {selectedKey
              ? 'Nothing received this month.'
              : 'Mark an invoice paid and it will appear here.'}
          </EmptyState>
        ) : (
          <ul className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
            {clients.map((row) => {
              const selected = row.projectId === projectId;
              return (
                <li key={row.projectId}>
                  <button
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setProjectId(selected ? null : row.projectId)}
                    className={cn(
                      'flex min-h-[42px] w-full items-center gap-3 text-left transition-opacity',
                      projectId && !selected && 'opacity-40'
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className={cn('h-7 w-2.5 shrink-0 transition-[width]', selected && 'w-4')}
                      style={{ background: PAINTS[row.paint].color }}
                    />
                    <span className="min-w-0 flex-1 truncate font-medium">{row.client}</span>
                    <span className="shrink-0 tabular-nums">
                      {formatMoneyWhole(row.totalCents)}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}

        <a
          href="/api/exports/invoices"
          download
          className="inline-flex min-h-11 shrink-0 items-center gap-1.5 text-label text-muted-foreground underline underline-offset-3 hover:text-foreground max-md:hidden"
        >
          <Download className="size-3.5" aria-hidden="true" />
          Download all invoices (CSV)
        </a>
      </section>
    </div>
  );
}

/**
 * A month's bar, stacked largest client at the bottom, each in its paint.
 * With a project chosen, the other paints step back.
 */
function MonthBar({
  month,
  peak,
  index,
  projectId,
}: {
  month: EarningsMonth;
  peak: number;
  index: number;
  projectId: string | null;
}) {
  return (
    <span
      className="flex w-full max-w-7 origin-bottom flex-col-reverse [--tallest:112px] motion-safe:animate-bar-grow md:max-w-11 md:[--tallest:208px] [&>*+*]:border-b [&>*+*]:border-background"
      style={{
        height: `calc(var(--tallest) * ${Math.max(month.totalCents / peak, 0.02)})`,
        animationDelay: `${index * 50}ms`,
      }}
    >
      {month.clients.map((client) => (
        <span
          key={client.projectId}
          className={cn(
            'block min-h-px basis-0 transition-opacity duration-300',
            projectId && client.projectId !== projectId && 'opacity-20'
          )}
          style={{ flexGrow: client.totalCents, background: PAINTS[client.paint].color }}
        />
      ))}
    </span>
  );
}

/** Best month, the monthly average, and how the money splits. */
function Insights({
  best,
  averageCents,
  feesCents,
  productProfitCents,
}: {
  best: EarningsMonth | null;
  averageCents: number;
  feesCents: number;
  productProfitCents: number;
}) {
  if (!best) return null;
  const split = feesCents + productProfitCents;
  const feesShare = split > 0 ? Math.round((feesCents / split) * 100) : 0;

  return (
    <>
      <p className="mt-2 text-label text-muted-foreground tabular-nums md:hidden">
        Best {best.label} {formatMoneyWhole(best.totalCents)} · Average{' '}
        {formatMoneyWhole(averageCents)} a month
      </p>

      <dl className="mt-8 hidden grid-cols-3 gap-8 border-t border-border pt-5 md:grid">
        <div>
          <dt className="text-label text-muted-foreground">Best month</dt>
          <dd className="font-serif text-title tabular-nums">
            {formatMoneyWhole(best.totalCents)}
          </dd>
          <dd className="text-label text-muted-foreground">{best.label}</dd>
        </div>
        <div>
          <dt className="text-label text-muted-foreground">Monthly average</dt>
          <dd className="font-serif text-title tabular-nums">
            {formatMoneyWhole(averageCents)}
          </dd>
        </div>
        {split > 0 && (
          <div>
            <dt className="text-label text-muted-foreground">Where it came from</dt>
            <dd className="mt-2.5 flex h-2" aria-hidden="true">
              <span className="bg-foreground" style={{ flexGrow: feesCents }} />
              <span className="bg-foreground/25" style={{ flexGrow: productProfitCents }} />
            </dd>
            <dd className="mt-1.5 text-label text-muted-foreground tabular-nums">
              Fees {feesShare}% · Product {100 - feesShare}%
            </dd>
          </div>
        )}
      </dl>
    </>
  );
}
