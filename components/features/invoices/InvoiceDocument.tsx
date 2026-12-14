import { Check } from 'lucide-react';
import {
  invoiceSections,
  lineDate,
  lineTradeFee,
  type InvoiceLine,
  type InvoiceSection,
} from '@/lib/domain/invoice-lines';
import { formatMoney } from '@/lib/domain/money';
import type { InvoiceIssuer } from '@/lib/domain/settings';
import { cn } from '@/lib/utils';

/** On desktop the invoice sits on a sheet; phones are already sheet-sized. */
export const PAPER = 'md:mt-2 md:border md:border-border md:px-6 md:pb-6';

/** Printed values (titles, dates, client details) are set in spaced caps. */
const VALUE = 'uppercase tracking-[0.04em]';

/** Lets the draft leave lines off: each line's title becomes a toggle. */
export interface LineToggle {
  excluded: ReadonlySet<string>;
  onToggle: (id: string) => void;
}

/**
 * The on-screen invoice, shared by the draft and generated invoices. It
 * follows the same layout as the PDF (`lib/invoices/pdf.ts`): a paint stripe,
 * the letterhead, the client, then design services and furnishings, each in
 * its own table, and the payment note beside the total.
 */
export function InvoiceDocument({
  label,
  from,
  billTo,
  lines,
  totalCents,
  paymentNote = '',
  stamp,
  toggle,
}: {
  /** The accessible name, such as "Invoice #1042" or "Draft invoice". */
  label: string;
  from: InvoiceIssuer;
  billTo: { client: string; project: string; address: string };
  lines: readonly InvoiceLine[];
  totalCents: number;
  paymentNote?: string;
  /** A rubber stamp beside the total, such as "Paid" and its date. */
  stamp?: { label: string; detail: string };
  toggle?: LineToggle;
}) {
  const details = from.details.split('\n').filter(Boolean);
  const address = billTo.address.split('\n').filter((line) => line.trim());

  return (
    <article aria-label={label} className="flex flex-col gap-6 text-label">
      {/* The stripe runs to the sheet's edges on desktop. */}
      <div aria-hidden="true" className="h-1.5 bg-paint-accent md:-mx-6" />

      <header>
        {/* The business name wraps, never truncates, matching the PDF. */}
        <p className="text-base font-medium text-balance break-words">{from.name}</p>
        {details.length > 0 && (
          <p className="mt-0.5 text-muted-foreground">
            {details.map((line) => (
              <span key={line} className="block break-words">
                {line}
              </span>
            ))}
          </p>
        )}
      </header>

      <div className="text-muted-foreground">
        Billed to
        <span className={cn('block font-medium text-foreground', VALUE)}>{billTo.client}</span>
        {[billTo.project, ...address].map((line, index) => (
          <span key={index} className={cn('block break-words', VALUE)}>
            {line}
          </span>
        ))}
      </div>

      {invoiceSections(lines).map((section) => (
        <SectionTable key={section.key} section={section} toggle={toggle} />
      ))}

      <div className="flex items-end justify-between gap-6 border-t border-foreground pt-3">
        <div className="min-w-0 text-muted-foreground">
          {paymentNote && (
            <>
              Payment
              <p className="whitespace-pre-line text-foreground">{paymentNote}</p>
            </>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-4">
          {stamp && <Stamp {...stamp} />}
          <div className="text-right text-muted-foreground">
            Total due
            <span className="block text-title font-medium text-paint-accent tabular-nums">
              {formatMoney(totalCents)}
            </span>
          </div>
        </div>
      </div>
    </article>
  );
}

function SectionTable({ section, toggle }: { section: InvoiceSection; toggle?: LineToggle }) {
  const services = section.key === 'services';
  const [first, second, amount] = section.columns;

  return (
    <section>
      <h3 className="mb-1.5 font-medium text-paint-accent">{section.title}</h3>
      <table className="w-full border-collapse">
        <thead className="text-muted-foreground">
          <tr className="border-b border-border">
            <th scope="col" className={cn('pb-1.5 text-left font-normal', services && 'w-16')}>
              {first}
            </th>
            <th
              scope="col"
              className={cn('pb-1.5 font-normal', services ? 'text-left' : 'w-20 text-right')}
            >
              {second}
            </th>
            <th scope="col" className="w-24 pb-1.5 text-right font-normal">
              {amount}
            </th>
          </tr>
        </thead>
        <tbody>
          {section.lines.map((line, index) => {
            const excluded = toggle?.excluded.has(line.id) ?? false;
            const title = <LineTitle line={line} toggle={toggle} excluded={excluded} />;
            // A little air under the heading rule, then the rows run unruled.
            const cell = cn('pb-1 align-baseline', index === 0 ? 'pt-2.5' : 'pt-1');

            return (
              <tr key={line.id} className={cn('transition-opacity', excluded && 'opacity-40')}>
                {services ? (
                  <>
                    <td className={cn(cell, 'whitespace-nowrap text-muted-foreground', VALUE)}>
                      {lineDate(line)}
                    </td>
                    <td className={cell}>{title}</td>
                  </>
                ) : (
                  <>
                    <td className={cell}>{title}</td>
                    <td className={cn(cell, 'text-right tabular-nums')}>{lineTradeFee(line)}</td>
                  </>
                )}
                <td className={cn(cell, 'text-right whitespace-nowrap tabular-nums')}>
                  {formatMoney(line.amountCents)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}

/** A line's title; in the draft, a real button that leaves the line off. */
function LineTitle({
  line,
  toggle,
  excluded,
}: {
  line: InvoiceLine;
  toggle?: LineToggle;
  excluded: boolean;
}) {
  const text = (
    <span className={cn('break-words', VALUE, excluded && 'line-through')}>{line.title}</span>
  );
  if (!toggle) return text;

  return (
    <button
      type="button"
      aria-pressed={!excluded}
      onClick={() => toggle.onToggle(line.id)}
      className="flex min-h-8 w-full items-center gap-2 text-left max-md:min-h-11"
    >
      <span
        aria-hidden="true"
        className={cn(
          'grid size-4 shrink-0 place-items-center',
          excluded ? 'border border-foreground' : 'bg-paint-accent text-white'
        )}
      >
        {!excluded && <Check className="size-3" strokeWidth={3} />}
      </span>
      {text}
    </button>
  );
}

/** A square rubber stamp in the paint's accent, set down at a slight angle. */
function Stamp({ label, detail }: { label: string; detail: string }) {
  return (
    <span className="-rotate-6 border-2 border-paint-accent px-2 py-0.5 text-center text-paint-accent motion-safe:animate-pop">
      <span className="block font-semibold tracking-[0.2em] uppercase">{label}</span>
      <span className="block text-[0.6875rem] leading-tight">{detail}</span>
    </span>
  );
}
