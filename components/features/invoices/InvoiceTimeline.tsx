import { formatDate } from '@/lib/domain/dates';
import type { InvoiceStatus } from '@/lib/domain/invoices';
import type { Invoice } from '@/lib/domain/types';
import { cn } from '@/lib/utils';

const DAY_MS = 24 * 60 * 60 * 1000;

interface Step {
  label: string;
  done: boolean;
  detail: string;
  late?: boolean;
}

/** What the last, unpaid step says: when it is due, or how late it is. */
function paidDetail(invoice: Invoice, status: InvoiceStatus, now: Date): Pick<Step, 'detail' | 'late'> {
  if (invoice.paidAt) return { detail: formatDate(invoice.paidAt) };
  if (status === 'Overdue' && invoice.dueAt) {
    const days = Math.max(1, Math.floor((now.getTime() - invoice.dueAt.getTime()) / DAY_MS));
    return { detail: `${days} ${days === 1 ? 'day' : 'days'} overdue`, late: true };
  }
  if (invoice.dueAt) return { detail: `Due ${formatDate(invoice.dueAt)}` };
  return { detail: 'Not yet' };
}

/** Created · Sent · Paid, in the paint, with a date under each step reached. */
export function InvoiceTimeline({
  invoice,
  status,
  now = new Date(),
}: {
  invoice: Invoice;
  status: InvoiceStatus;
  now?: Date;
}) {
  const steps: Step[] = [
    { label: 'Created', done: true, detail: formatDate(invoice.createdAt) },
    {
      label: 'Sent',
      done: invoice.sentAt !== null,
      detail: invoice.sentAt ? formatDate(invoice.sentAt) : 'Not yet',
    },
    { label: 'Paid', done: invoice.paidAt !== null, ...paidDetail(invoice, status, now) },
  ];

  return (
    <ol aria-label="Invoice progress" className="grid grid-cols-3 pt-2">
      {steps.map((step, index) => (
        <li key={step.label} className="min-w-0">
          <div className="flex items-center" aria-hidden="true">
            <i
              className={cn(
                'size-2.5 shrink-0',
                step.done
                  ? 'bg-paint-accent motion-safe:animate-pop'
                  : step.late
                    ? 'bg-destructive'
                    : 'border border-border bg-background'
              )}
              style={{ animationDelay: `${index * 120}ms` }}
            />
            {index < steps.length - 1 && (
              <i
                className={cn(
                  'h-px flex-1',
                  steps[index + 1].done ? 'bg-paint-accent' : 'bg-border'
                )}
              />
            )}
          </div>
          <p className={cn('pt-1.5 text-label font-medium', !step.done && 'text-muted-foreground')}>
            {step.label}
            <span className="sr-only">{step.done ? ', done' : ', not yet'}</span>
          </p>
          <p
            className={cn(
              'truncate text-label tabular-nums',
              step.late ? 'text-destructive' : 'text-muted-foreground'
            )}
          >
            {step.detail}
          </p>
        </li>
      ))}
    </ol>
  );
}
