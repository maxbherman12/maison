import type { Metadata } from 'next';
import { EarningsView } from '@/components/features/earnings/EarningsView';
import { AppShell } from '@/components/layout/AppShell';
import {
  buildEarningsMonths,
  earningsWindowStart,
} from '@/lib/domain/earnings';
import { sumCents } from '@/lib/domain/money';
import { getServices } from '@/lib/services';

export const metadata: Metadata = {
  title: 'Earnings · Maison',
};

const MONTHS_SHOWN = 6;

export default async function EarningsPage() {
  const { invoices, projects } = await getServices();
  const now = new Date();
  const [paid, projectList] = await Promise.all([
    invoices.paidSince(earningsWindowStart(now, MONTHS_SHOWN)),
    projects.list(),
  ]);

  return (
    <AppShell fill>
      <EarningsView
        months={buildEarningsMonths(paid, now, MONTHS_SHOWN)}
        awaitingCents={sumCents(projectList, (project) => project.awaitingCents)}
        overdueCents={sumCents(projectList, (project) => project.overdueCents)}
      />
    </AppShell>
  );
}
