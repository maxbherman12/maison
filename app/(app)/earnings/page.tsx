import type { Metadata } from 'next';
import { EarningsView } from '@/components/features/earnings/EarningsView';
import { AppShell } from '@/components/layout/AppShell';
import {
  buildEarningsMonths,
  earningsWindowStart,
  parseEarningsRange,
  rangeMonthCount,
} from '@/lib/domain/earnings';
import { sumCents } from '@/lib/domain/money';
import { getServices } from '@/lib/services';

export const metadata: Metadata = {
  title: 'Earnings · Maison',
};

export default async function EarningsPage({
  searchParams,
}: {
  searchParams: Promise<{ range?: string }>;
}) {
  const range = parseEarningsRange((await searchParams).range);
  const { invoices, projects } = await getServices();
  const now = new Date();
  const count = rangeMonthCount(range, now);
  const [paid, projectList] = await Promise.all([
    invoices.paidSince(earningsWindowStart(now, count)),
    projects.list(),
  ]);

  return (
    <AppShell fill>
      {/* Keyed by range, so a month or project chosen in one range does not linger. */}
      <EarningsView
        key={range}
        range={range}
        months={buildEarningsMonths(paid, now, count)}
        awaitingCents={sumCents(projectList, (project) => project.awaitingCents)}
        overdueCents={sumCents(projectList, (project) => project.overdueCents)}
      />
    </AppShell>
  );
}
