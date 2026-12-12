'use client';

import { useState, type ReactNode } from 'react';
import Link from 'next/link';
import { ChevronLeft, Pencil } from 'lucide-react';
import { buildBillableItems, totalCents } from '@/lib/domain/billing';
import { budgetStanding, type BudgetStanding } from '@/lib/domain/budget';
import { formatMoneyWhole } from '@/lib/domain/money';
import { paintStyle } from '@/lib/domain/paints';
import { invoiceBalance, projectStanding } from '@/lib/domain/standing';
import { furnitureSummary, invoiceSummary, timeSummary } from '@/lib/domain/summaries';
import type { InvoiceListItem, ProjectDetail } from '@/lib/domain/types';
import { cn } from '@/lib/utils';
import { AccountMenu } from '@/components/features/auth/AccountMenu';
import { RunningTimerBar, StartTimerButton } from '@/components/features/timer/TimerControl';
import { buttonVariants } from '@/components/ui/button';
import { CountUp } from '@/components/ui/count-up';
import { SegmentedTabs } from '@/components/ui/segmented-tabs';
import type { LogType } from './log/log-types';
import { FurnitureList, InvoiceList, TimeList } from './ProjectLists';
import { RestoreProjectButton } from './RestoreProject';
import { WallTransition } from './WallTransition';

type ProjectTab = 'time' | 'furniture' | 'invoices';

/**
 * A client's painted wall above their three lists. Phones show one list at a
 * time under tabs. Desktop shows all three side by side.
 */
export function ProjectOverview({
  project,
  invoices,
  morph = false,
}: {
  project: ProjectDetail;
  invoices: InvoiceListItem[];
  /** The routed project page: on phones its wall is where the stripe lands. */
  morph?: boolean;
}) {
  const [tab, setTab] = useState<ProjectTab>('time');
  const base = `/projects/${project.id}`;
  const pending = buildBillableItems(project);
  const outstanding = totalCents(pending);
  const timeCount = pending.filter((item) => item.kind !== 'furniture').length;
  const invoiceNumbers = new Map(invoices.map((invoice) => [invoice.id, invoice.number]));

  const addLink = (type: LogType, label: string) => (
    <Link
      href={`${base}/log?type=${type}`}
      className="inline-flex min-h-8 items-center text-label underline underline-offset-3 max-md:min-h-11"
    >
      {label}
    </Link>
  );
  const logTime = (
    <span className="flex items-center gap-4">
      {addLink('hours', 'Log time')}
      <StartTimerButton projectId={project.id} />
    </span>
  );
  const addPiece = addLink('furniture', 'Add a piece');

  const budget = budgetStanding(
    project.budgetCents,
    outstanding + invoices.reduce((sum, invoice) => sum + invoice.totalCents, 0)
  );

  const standing = projectStanding({
    outstandingCents: outstanding,
    ...invoiceBalance(invoices),
  });

  // With nothing to invoice, adding work is the only next step, so it is the
  // one solid button instead of sitting beside a disabled Invoice.
  const archived = project.archivedAt !== null;

  // Archived projects are read-only, so restoring is the only action.
  const actions = (outline: 'outline' | 'onPaintOutline', solid: 'default' | 'onPaint') =>
    archived ? (
      <RestoreProjectButton projectId={project.id} variant={solid} />
    ) : outstanding > 0 ? (
      <>
        <Link
          href={`${base}/log`}
          className={buttonVariants({ variant: outline, size: 'xl' })}
        >
          Add
        </Link>
        <Link
          href={`${base}/invoices/new`}
          className={buttonVariants({ variant: solid, size: 'xl' })}
        >
          Invoice
        </Link>
      </>
    ) : (
      <Link
        href={`${base}/log`}
        className={buttonVariants({ variant: solid, size: 'xl' })}
      >
        Add
      </Link>
    );

  return (
    <div
      data-paint-scope
      style={paintStyle(project.paint)}
      className="flex min-h-0 flex-1 flex-col"
    >
      <WallTransition id={project.id} enabled={morph}>
        <header className="grid shrink-0 grid-cols-[minmax(0,1fr)_auto] gap-x-3 bg-primary px-6 pt-[max(0.5rem,env(safe-area-inset-top))] pb-3.5 text-primary-foreground md:items-end md:px-8 md:py-6">
          <div className="col-span-2 flex items-center gap-0.5 md:col-span-1">
            <Link
              href="/projects"
              aria-label="All projects"
              className="-ml-2.5 flex size-11 shrink-0 items-center justify-center md:hidden"
            >
              <ChevronLeft className="size-5" aria-hidden="true" />
            </Link>
            <h1 className="line-clamp-2 min-w-0 font-serif text-heading font-normal break-words md:text-amount">
              {project.client}
            </h1>
            <Link
              href={`${base}/edit`}
              aria-label="Edit project details"
              title="Edit project details"
              className="flex size-11 shrink-0 items-center justify-center opacity-85 hover:opacity-100"
            >
              <Pencil className="size-3.5" aria-hidden="true" />
            </Link>
            <AccountMenu className="-mr-2.5 ml-auto text-inherit md:hidden" />
          </div>

          <p className="min-w-0 self-end pl-[26px] text-label opacity-85 md:col-start-1 md:row-start-2 md:pl-0">
            <span className="block truncate md:inline">
              {project.name}
              {project.archivedAt && <b className="font-medium"> · Archived</b>}
            </span>
            <span className="max-md:hidden"> · {project.address && `${project.address} · `}</span>
            <span className="block md:inline">
              {formatMoneyWhole(project.hourlyRateCents)} an hour
            </span>
          </p>

          <div className="text-right md:col-start-2 md:row-span-2 md:row-start-1">
            {standing.kind === 'paid' ? (
              <p className="font-serif text-name max-md:leading-none">{standing.label}</p>
            ) : (
              <>
                <CountUp
                  value={standing.amountCents}
                  format={formatMoneyWhole}
                  className="block font-serif text-name tabular-nums md:text-amount max-md:leading-none"
                />
                <p className="text-label opacity-85">
                  {standing.label}
                  {standing.overdueCents > 0 && (
                    // Its own line on phones, so the label never crowds the project name.
                    <b className="font-medium max-md:block">
                      <span className="max-md:hidden"> · </span>
                      {formatMoneyWhole(standing.overdueCents)} overdue
                    </b>
                  )}
                </p>
              </>
            )}
            <div className="hidden gap-2 pt-3 md:flex md:w-64">
              {actions('onPaintOutline', 'onPaint')}
            </div>
          </div>
          {budget && <BudgetBar budget={budget} />}
          {!archived && <RunningTimerBar projectId={project.id} />}
        </header>
      </WallTransition>

      <SegmentedTabs
        ariaLabel="Project lists"
        idPrefix="project"
        value={tab}
        onChange={setTab}
        items={[
          { value: 'time', label: 'Time', count: timeCount },
          { value: 'furniture', label: 'Furniture', count: project.furniture.length },
          { value: 'invoices', label: 'Invoices', count: invoices.length },
        ]}
        className="mx-6 shrink-0 md:hidden"
      />

      <div className="grid min-h-0 flex-1 grid-rows-[minmax(0,1fr)] md:grid-cols-[1.2fr_1fr_1fr] md:divide-x md:divide-border">
        <Column
          value="time"
          tab={tab}
          heading={`Time and charges · ${timeCount}`}
          action={archived ? undefined : logTime}
          summary={timeSummary(project.charges)}
        >
          <TimeList project={project} readOnly={archived} />
          {!archived && <div className="md:hidden">{logTime}</div>}
        </Column>
        <Column
          value="furniture"
          tab={tab}
          heading={`Furniture · ${project.furniture.length}`}
          action={archived ? undefined : addPiece}
          summary={furnitureSummary(project.furniture)}
        >
          <FurnitureList
            project={project}
            invoiceNumbers={invoiceNumbers}
            readOnly={archived}
          />
          {!archived && <div className="md:hidden">{addPiece}</div>}
        </Column>
        <Column
          value="invoices"
          tab={tab}
          heading={`Invoices · ${invoices.length}`}
          summary={invoiceSummary(invoices)}
        >
          <InvoiceList projectId={project.id} invoices={invoices} />
        </Column>
      </div>

      <footer className="flex shrink-0 gap-2.5 px-5 pt-2.5 pb-[max(1.125rem,env(safe-area-inset-bottom))] md:hidden">
        {actions('outline', 'default')}
      </footer>
    </div>
  );
}

/** How much of the budget is committed, as a thin line on the wall. */
function BudgetBar({ budget }: { budget: BudgetStanding }) {
  return (
    <div className="col-span-2 flex items-center gap-3 pt-3">
      <span
        role="meter"
        aria-label="Budget used"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(budget.fill * 100)}
        className="relative h-[3px] flex-1 bg-primary-foreground/25"
      >
        <span
          className="absolute inset-y-0 left-0 origin-left bg-primary-foreground motion-safe:animate-fill-x"
          style={{ width: `${budget.fill * 100}%`, animationDelay: '200ms' }}
        />
      </span>
      {/* Over budget is said in bold, not red: red is for overdue and delete. */}
      <span className={cn('shrink-0 text-label tabular-nums', budget.over ? 'font-medium' : 'opacity-85')}>
        {budget.label}
      </span>
    </div>
  );
}

function Column({
  value,
  tab,
  heading,
  action,
  summary,
  children,
}: {
  value: ProjectTab;
  tab: ProjectTab;
  heading: string;
  action?: ReactNode;
  /** One muted line under the list, such as "1 of 4 delivered". */
  summary?: string | null;
  children: ReactNode;
}) {
  return (
    <section
      id={`project-panel-${value}`}
      aria-labelledby={`project-tab-${value}`}
      className={cn(
        'flex min-h-0 min-w-0 flex-col px-6 pt-1 md:px-5.5 md:pt-4 md:pb-3',
        tab !== value && 'max-md:hidden'
      )}
    >
      <div className="hidden min-h-8 shrink-0 items-center justify-between pb-1 md:flex">
        <h2 className="text-label font-medium text-foreground">{heading}</h2>
        {action}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">{children}</div>
      {summary && (
        <p className="shrink-0 border-t border-border pt-2 pb-1 text-label text-muted-foreground tabular-nums">
          {summary}
        </p>
      )}
    </section>
  );
}
