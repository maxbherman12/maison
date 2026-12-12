'use client';

import { useOptimistic, useTransition, type ReactNode } from 'react';
import Link from 'next/link';
import { Check, ChevronDown, ChevronRight } from 'lucide-react';
import { moveFurniture } from '@/lib/actions/furniture';
import { buildBillableItems } from '@/lib/domain/billing';
import { formatDate, todayLocal } from '@/lib/domain/dates';
import {
  deliveryNote,
  FURNITURE_STATUSES,
  FURNITURE_STATUS_LABELS,
  groupByRoom,
  type FurnitureStatus,
} from '@/lib/domain/furniture';
import {
  formatInvoiceNumber,
  getInvoiceStatus,
  INVOICE_STATUS_LABELS,
} from '@/lib/domain/invoices';
import { formatMoney } from '@/lib/domain/money';
import { furniturePhotoUrl } from '@/lib/domain/photos';
import { furnitureBilledCents } from '@/lib/domain/pricing';
import type { InvoiceListItem, ProjectDetail } from '@/lib/domain/types';
import { cn } from '@/lib/utils';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { EmptyState } from '@/components/ui/empty-state';
import { Toast, useNotice } from '@/components/ui/toast';

const ROW_CLASS = 'group flex min-h-14 min-w-0 flex-1 items-center gap-2.5 py-1.5';

function RowText({ title, detail }: { title: string; detail: ReactNode }) {
  return (
    <span className="min-w-0 flex-1">
      <span className="line-clamp-2 block font-medium break-words md:group-hover:underline md:group-hover:underline-offset-3">
        {title}
      </span>
      <span className="block text-label text-muted-foreground">
        {detail}
      </span>
    </span>
  );
}

/** A row that opens its item, or a plain row when the project is read-only. */
function ItemRow({
  href,
  readOnly,
  children,
}: {
  href: string;
  readOnly: boolean;
  children: ReactNode;
}) {
  return readOnly ? (
    <div className={ROW_CLASS}>{children}</div>
  ) : (
    <Link href={href} className={ROW_CLASS}>
      {children}
    </Link>
  );
}

function Chevron() {
  return (
    <ChevronRight
      className="size-3 shrink-0 text-muted-foreground/60"
      aria-hidden="true"
    />
  );
}

/** Logged time and charges still waiting to be invoiced. */
/** Invoice numbers by id, so a billed row can say which invoice it is on. */
export type InvoiceNumbers = ReadonlyMap<string, number>;

function billedOn(invoiceNumbers: InvoiceNumbers, invoiceId: string): string {
  const number = invoiceNumbers.get(invoiceId);
  return number === undefined ? 'Invoiced' : `On ${formatInvoiceNumber(number)}`;
}

/** Logged time and charges still waiting to be invoiced. */
export function TimeList({
  project,
  readOnly = false,
}: {
  project: ProjectDetail;
  /** An archived project: rows show but do not open. */
  readOnly?: boolean;
}) {
  const items = buildBillableItems(project).filter(
    (item) => item.kind !== 'furniture'
  );
  if (items.length === 0) {
    return <EmptyState art="time">No time or charges waiting to be invoiced.</EmptyState>;
  }

  return (
    <ul>
      {items.map((item) => (
        <li key={item.id}>
          <ItemRow href={`/projects/${project.id}/items/${item.id}`} readOnly={readOnly}>
            <RowText
              title={item.title}
              detail={`${formatDate(item.date)} · ${
                item.kind === 'hours' ? `${item.hours} hours` : 'Charge'
              }`}
            />
            <span className="shrink-0 tabular-nums">
              {formatMoney(item.amountCents)}
            </span>
            {!readOnly && <Chevron />}
          </ItemRow>
        </li>
      ))}
    </ul>
  );
}

function StatusPips({ status }: { status: FurnitureStatus }) {
  const reached = FURNITURE_STATUSES.indexOf(status);

  return (
    <span className="flex gap-[3px]" aria-hidden="true">
      {FURNITURE_STATUSES.map((stage, index) => (
        <i
          key={stage}
          // Each pip changes a beat after the one before, so a move reads as progress.
          style={{ transitionDelay: `${index * 70}ms` }}
          className={cn(
            'h-[3px] w-3.25 motion-safe:transition-colors motion-safe:duration-300',
            index <= reached ? 'bg-paint-accent' : 'bg-border'
          )}
        />
      ))}
    </span>
  );
}

export function FurnitureList({
  project,
  invoiceNumbers,
  readOnly = false,
}: {
  project: ProjectDetail;
  invoiceNumbers: InvoiceNumbers;
  /** An archived project: rows show but do not open, and status is fixed. */
  readOnly?: boolean;
}) {
  const [notice, setNotice] = useNotice(5000);
  const [, startTransition] = useTransition();
  const [furniture, moveOptimistically] = useOptimistic(
    project.furniture,
    (items, move: { id: string; status: FurnitureStatus }) =>
      items.map((item) =>
        item.id === move.id ? { ...item, status: move.status } : item
      )
  );

  /** Moves a piece; `undoTo` offers the way back in a toast. */
  const move = (id: string, status: FurnitureStatus, undoTo?: FurnitureStatus) =>
    startTransition(async () => {
      moveOptimistically({ id, status });
      const result = await moveFurniture(id, status);
      if (!result.ok) {
        setNotice({ tone: 'error', text: result.error });
        return;
      }
      const name = furniture.find((item) => item.id === id)?.name;
      setNotice(
        undoTo && name
          ? {
              tone: 'success',
              text: `${name} · ${FURNITURE_STATUS_LABELS[status]}`,
              action: { label: 'Undo', onClick: () => move(id, undoTo) },
            }
          : null
      );
    });

  if (furniture.length === 0) {
    return <EmptyState art="furniture">No furniture yet.</EmptyState>;
  }

  const today = todayLocal();
  const renderItem = (item: (typeof furniture)[number]) => {
    const delivery = deliveryNote(item, today);
    return (
      <li key={item.id} className="flex items-center gap-2">
        <ItemRow href={`/projects/${project.id}/items/${item.id}`} readOnly={readOnly}>
          {item.photoVersion && (
            <img
              src={furniturePhotoUrl(item.id, item.photoVersion)}
              alt=""
              loading="lazy"
              className="size-11 shrink-0 bg-muted object-cover"
            />
          )}
          <RowText
            title={item.name}
            detail={
              <>
                {[
                  item.invoiceId
                    ? billedOn(invoiceNumbers, item.invoiceId)
                    : `${formatMoney(furnitureBilledCents(item, project.markupBps))} to invoice`,
                  item.vendor,
                ]
                  .filter(Boolean)
                  .join(' · ')}
                {delivery && (
                  <span className={cn('block', delivery.late && 'text-destructive')}>
                    {delivery.text}
                  </span>
                )}
              </>
            }
          />
        </ItemRow>

        {readOnly ? (
          <span className="grid min-h-11 shrink-0 content-center justify-items-end gap-1 text-label whitespace-nowrap">
            {FURNITURE_STATUS_LABELS[item.status]}
            <StatusPips status={item.status} />
          </span>
        ) : (
          <DropdownMenu>
            <DropdownMenuTrigger
              aria-label={`Status: ${FURNITURE_STATUS_LABELS[item.status]}. Change status`}
              className="grid min-h-11 shrink-0 content-center justify-items-end gap-1 text-label whitespace-nowrap"
            >
              <span className="inline-flex items-center gap-[3px]">
                {FURNITURE_STATUS_LABELS[item.status]}
                <ChevronDown className="size-3" aria-hidden="true" />
              </span>
              <StatusPips status={item.status} />
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              {FURNITURE_STATUSES.map((status) => (
                <DropdownMenuItem
                  key={status}
                  onClick={() =>
                    status !== item.status && move(item.id, status, item.status)
                  }
                >
                  <span className="flex-1">
                    {FURNITURE_STATUS_LABELS[status]}
                  </span>
                  {status === item.status && (
                    <Check className="text-muted-foreground" aria-label="Current status" />
                  )}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </li>
    );
  };

  return (
    <>
      {groupByRoom(furniture).map((group) =>
        group.room === null ? (
          <ul key="all">{group.items.map(renderItem)}</ul>
        ) : (
          <section key={group.room} aria-label={group.room} className="pt-2 first:pt-0">
            <h3 className="flex items-baseline justify-between border-b border-border pb-1 text-label font-medium text-foreground">
              {group.room}
              <span className="font-normal text-muted-foreground">{group.items.length}</span>
            </h3>
            <ul>{group.items.map(renderItem)}</ul>
          </section>
        )
      )}
      <Toast notice={notice} onDismiss={() => setNotice(null)} />
    </>
  );
}

export function InvoiceList({
  projectId,
  invoices,
}: {
  projectId: string;
  invoices: InvoiceListItem[];
}) {
  if (invoices.length === 0) {
    return <EmptyState art="invoices">No invoices yet.</EmptyState>;
  }

  return (
    <ul>
      {invoices.map((invoice) => {
        const status = getInvoiceStatus(invoice);

        return (
          <li key={invoice.id}>
            <Link
              href={`/projects/${projectId}/invoices/${invoice.id}`}
              className={ROW_CLASS}
            >
              <RowText
                title={`Invoice ${formatInvoiceNumber(invoice.number)}`}
                detail={`${formatDate(invoice.createdAt)} · ${formatMoney(invoice.totalCents)}`}
              />
              <span
                className={cn(
                  'inline-flex shrink-0 items-center gap-1.5 text-label',
                  status === 'Overdue' ? 'text-destructive' : 'text-muted-foreground'
                )}
              >
                {status === 'Overdue' && (
                  <i className="size-2 bg-destructive" aria-hidden="true" />
                )}
                {INVOICE_STATUS_LABELS[status]}
              </span>
              <Chevron />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
