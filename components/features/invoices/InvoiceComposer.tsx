'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Check } from 'lucide-react';
import { generateInvoice } from '@/lib/actions/invoices';
import { useAction } from '@/lib/actions/use-action';
import {
  buildBillableItems,
  totalCents,
  type BillableItem,
} from '@/lib/domain/billing';
import { formatDate } from '@/lib/domain/dates';
import { formatMoney } from '@/lib/domain/money';
import type { InvoiceIssuer } from '@/lib/domain/settings';
import type { AccountSettings, ProjectDetail } from '@/lib/domain/types';
import { cn } from '@/lib/utils';
import { Confirmation } from '@/components/layout/Confirmation';
import { FlowBack, FlowBody, FlowFooter } from '@/components/layout/FlowPanel';
import { Alert } from '@/components/ui/alert';
import { Button, buttonVariants } from '@/components/ui/button';
import { InvoiceDocument, PAPER } from './InvoiceDocument';

function itemDetail(item: BillableItem): string {
  switch (item.kind) {
    case 'hours':
      return `${formatDate(item.date)} · ${item.hours} hours`;
    case 'charge':
      return formatDate(item.date);
    case 'furniture':
      // The vendor only: trade is the designer's cost and never faces the client.
      return item.vendor || 'Furniture';
  }
}

export function InvoiceComposer({
  project,
  issueDate,
  settings,
  issuer,
}: {
  project: ProjectDetail;
  issueDate: Date;
  /** The account's current invoice preferences, used for the draft. */
  settings: AccountSettings;
  issuer: InvoiceIssuer;
}) {
  const closeHref = `/projects/${project.id}`;
  const { run, pending, error } = useAction();
  const [excludedIds, setExcludedIds] = useState<ReadonlySet<string>>(new Set());
  const [created, setCreated] = useState<{ id: string; totalCents: number } | null>(null);

  const items = buildBillableItems(project);
  const included = items.filter((item) => !excludedIds.has(item.id));
  const total = totalCents(included);
  const allIncluded = excludedIds.size === 0;

  const toggle = (id: string) =>
    setExcludedIds((current) => {
      const next = new Set(current);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  if (created) {
    return (
      <Confirmation
        headline={
          <>
            <CreatedSheet totalCents={created.totalCents} />
            <h2 className="font-serif text-heading font-normal">Invoice created</h2>
          </>
        }
        detail={`${formatMoney(created.totalCents)} for ${project.client}. Download the PDF to send it, then mark it as sent.`}
        footer={
          <>
            <a
              href={`/api/invoices/${created.id}/pdf`}
              download
              className={buttonVariants({ variant: 'onPaintOutline', size: 'xl' })}
            >
              Download PDF
            </a>
            <Link
              href={`${closeHref}/invoices/${created.id}`}
              className={buttonVariants({ variant: 'onPaint', size: 'xl' })}
            >
              View invoice
            </Link>
          </>
        }
      />
    );
  }

  if (items.length === 0) {
    return (
      <FlowBody>
        <div>
          <FlowBack href={closeHref} />
        </div>
        <h2 className="pt-3 pb-2.5 font-serif text-heading font-normal">
          Nothing to invoice
        </h2>
        <p className="text-muted-foreground">
          Everything logged on this project has already been invoiced.
        </p>
      </FlowBody>
    );
  }

  return (
    <>
      <FlowBody>
        <div className="flex items-center justify-between gap-3">
          <FlowBack href={closeHref} />
          <p className="text-label text-muted-foreground">
            {included.length} of {items.length} included{' '}
            <button
              type="button"
              onClick={() =>
                setExcludedIds(allIncluded ? new Set(items.map((item) => item.id)) : new Set())
              }
              className="ml-1.5 inline-flex min-h-11 items-center text-foreground underline underline-offset-3"
            >
              {allIncluded ? 'Select none' : 'Select all'}
            </button>
          </p>
        </div>
        <div className={PAPER}>
          <InvoiceDocument
            label="Draft"
            style={settings.invoiceStyle}
            from={issuer}
            paymentNote={settings.paymentNote}
            billTo={{
              client: project.client,
              project: project.name,
              address: project.address,
            }}
            side={
              <>
                Issued
                <b className="block text-base font-medium text-foreground">
                  {formatDate(issueDate)}
                </b>
              </>
            }
            totalCents={total}
          >
            {items.map((item) => {
              const isIncluded = !excludedIds.has(item.id);

              return (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={isIncluded}
                  onClick={() => toggle(item.id)}
                  className={cn(
                    'flex w-full items-center gap-3 py-1.5 text-left transition-opacity',
                    !isIncluded && 'opacity-40'
                  )}
                >
                  <span
                    className={cn(
                      'grid size-5 shrink-0 place-items-center',
                      isIncluded
                        ? 'bg-paint-accent text-white'
                        : 'border border-foreground'
                    )}
                  >
                    {isIncluded && <Check className="size-3" strokeWidth={3} aria-hidden="true" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span
                      className={cn(
                        'block truncate font-medium',
                        !isIncluded && 'line-through'
                      )}
                    >
                      {item.title}
                    </span>
                    <span className="block truncate text-label text-muted-foreground">
                      {itemDetail(item)}
                    </span>
                  </span>
                  <span className="shrink-0 tabular-nums">
                    {formatMoney(item.amountCents)}
                  </span>
                </button>
              );
            })}
          </InvoiceDocument>
        </div>
        <p className="pt-2.5 text-center text-label text-muted-foreground">
          Tap a line to leave it off this invoice.{' '}
          <Link href="/settings?tab=invoices" className="underline underline-offset-2">
            Change style
          </Link>
        </p>
        {error && <Alert className="mt-3">{error}</Alert>}
      </FlowBody>

      <FlowFooter>
        <Button
          type="button"
          size="xl"
          disabled={pending || included.length === 0}
          onClick={() =>
            run(
              () =>
                generateInvoice({
                  projectId: project.id,
                  itemIds: included.map((item) => item.id),
                }),
              ({ id }) => setCreated({ id, totalCents: total })
            )
          }
        >
          {pending
            ? 'Creating…'
            : included.length > 0
              ? `Create invoice · ${formatMoney(total)}`
              : 'Create invoice'}
        </Button>
      </FlowFooter>
    </>
  );
}

/** A small sheet that slides up onto the paint, carrying the new total. */
function CreatedSheet({ totalCents }: { totalCents: number }) {
  return (
    <div
      aria-hidden="true"
      className="mb-3 grid w-32 gap-1.5 bg-background p-3 text-foreground motion-safe:animate-rise"
    >
      <i className="h-1 bg-paint-accent" />
      <i className="mt-2 h-1 w-3/4 bg-foreground/15" />
      <i className="h-1 w-1/2 bg-foreground/15" />
      <i className="h-1 w-2/3 bg-foreground/15" />
      <span className="mt-2 text-right font-serif text-sm tabular-nums">
        {formatMoney(totalCents)}
      </span>
    </div>
  );
}
