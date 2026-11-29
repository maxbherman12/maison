import type { ComponentType, ReactNode } from 'react';
import { formatMoney, formatMoneyWhole } from '@/lib/domain/money';
import { PAINTS, paintStyle, type Paint } from '@/lib/domain/paints';

export interface GuideStep {
  id: string;
  title: string;
  body: ReactNode;
  /** A small, static picture of the screen the step describes. */
  Illustration: ComponentType;
}

/**
 * The "How Maison works" walkthrough, in order. Add a step by adding an entry.
 * Illustrations are decorative mocks built from the app's own tokens; keep each
 * body to two or three lines so every step fits a phone without scrolling.
 */
export const GUIDE_STEPS: readonly GuideStep[] = [
  {
    id: 'clients',
    title: 'Your clients',
    body: (
      <>
        Each project is a client with its own paint colour. Start one with{' '}
        <b className="font-medium">New project</b>.
      </>
    ),
    Illustration: ClientsIllustration,
  },
  {
    id: 'log',
    title: 'Log time and charges',
    body: (
      <>
        Open a client and tap <b className="font-medium">Log</b> to record hours at
        the project’s rate, or a one-time charge.
      </>
    ),
    Illustration: LogIllustration,
  },
  {
    id: 'furniture',
    title: 'Track furniture',
    body: (
      <>
        Add each piece at trade price. Markup sets the client price, and the status
        follows it from order to delivery.
      </>
    ),
    Illustration: FurnitureIllustration,
  },
  {
    id: 'invoice',
    title: 'Invoice',
    body: (
      <>
        <b className="font-medium">Invoice</b> bills what’s pending as a PDF.{' '}
        <b className="font-medium">Email invoice</b>, then mark it sent and, later,
        paid.
      </>
    ),
    Illustration: InvoiceIllustration,
  },
  {
    id: 'earnings',
    title: 'Earnings and settings',
    body: (
      <>
        Earnings shows what you’ve been paid by month and by client. Settings holds
        your business details, invoice style, and payment terms.
      </>
    ),
    Illustration: EarningsIllustration,
  },
];

/** The frame every illustration sits in, so steps keep the same height. */
function Frame({ children, paint }: { children: ReactNode; paint?: Paint }) {
  return (
    <div
      aria-hidden="true"
      style={paint ? paintStyle(paint) : undefined}
      className="flex h-40 flex-col justify-center overflow-hidden border border-border bg-background px-4 select-none"
    >
      {children}
    </div>
  );
}

const SAMPLE_CLIENTS: { client: string; project: string; paint: Paint; cents: number }[] = [
  { client: 'Hartley', project: 'Townhouse', paint: 'verdigris', cents: 342_000 },
  { client: 'Okafor', project: 'Lake cottage', paint: 'ochre', cents: 0 },
  { client: 'Lindqvist', project: 'Loft', paint: 'delft', cents: 98_500 },
];

function ClientsIllustration() {
  return (
    <Frame>
      {SAMPLE_CLIENTS.map(({ client, project, paint, cents }) => (
        <div key={client} className="flex items-center gap-3 py-1">
          <span className="h-8 w-2.5 shrink-0" style={{ background: PAINTS[paint].color }} />
          <span className="min-w-0 flex-1 leading-tight">
            <span className="block font-serif text-lg">{client}</span>
            <span className="block text-xs text-muted-foreground">{project}</span>
          </span>
          <span className="text-sm tabular-nums">
            {cents > 0 ? formatMoneyWhole(cents) : (
              <span className="text-xs text-muted-foreground">Settled</span>
            )}
          </span>
        </div>
      ))}
    </Frame>
  );
}

function LogIllustration() {
  return (
    <Frame paint="verdigris">
      <div className="-mx-4 flex items-end justify-between bg-primary px-4 py-2.5 text-primary-foreground">
        <span className="font-serif text-xl">Hartley</span>
        <span className="border border-primary-foreground px-3 py-0.5 text-xs">Log</span>
      </div>
      <Line label="Site visit" detail="3.5 h × $150" amount={52_500} />
      <Line label="Lighting plan" detail="Other charge" amount={40_000} />
    </Frame>
  );
}

function FurnitureIllustration() {
  return (
    <Frame>
      <div className="flex items-baseline justify-between">
        <span className="font-serif text-lg">Walnut dining table</span>
        <span className="border border-foreground px-2 text-xs">Ordered</span>
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2 text-xs text-muted-foreground">
        <span>
          Trade
          <span className="block text-sm text-foreground tabular-nums">
            {formatMoneyWhole(420_000)}
          </span>
        </span>
        <span>
          Markup
          <span className="block text-sm text-foreground tabular-nums">25%</span>
        </span>
        <span>
          Client price
          <span className="block font-serif text-lg leading-tight text-foreground tabular-nums">
            {formatMoneyWhole(525_000)}
          </span>
        </span>
      </div>
      <div className="mt-3 flex gap-1">
        {['To order', 'Ordered', 'In transit', 'Delivered'].map((status, index) => (
          <span
            key={status}
            className={index <= 1 ? 'h-1 flex-1 bg-foreground' : 'h-1 flex-1 bg-border'}
          />
        ))}
      </div>
    </Frame>
  );
}

function InvoiceIllustration() {
  return (
    <Frame paint="verdigris">
      <div className="flex items-baseline justify-between">
        <span className="font-serif text-lg">Invoice #12</span>
        <span className="text-xs text-muted-foreground">Sent · due Dec 12</span>
      </div>
      <Line label="Design hours" detail="12 h" amount={180_000} />
      <Line label="Walnut dining table" detail="Furniture" amount={525_000} />
      <div className="mt-2 flex items-center justify-between">
        <span className="font-serif text-xl tabular-nums">{formatMoney(705_000)}</span>
        <span className="bg-primary px-3 py-1 text-xs text-primary-foreground">
          Email invoice
        </span>
      </div>
    </Frame>
  );
}

const SAMPLE_MONTHS = [38, 54, 46, 72, 60, 88];

function EarningsIllustration() {
  return (
    <Frame>
      <div className="flex items-end justify-between">
        <span className="text-xs text-muted-foreground">
          Received in November
          <span className="block font-serif text-2xl text-foreground tabular-nums">
            {formatMoneyWhole(845_000)}
          </span>
        </span>
        <div className="flex h-16 items-end gap-1.5">
          {SAMPLE_MONTHS.map((height, index) => (
            <span
              key={index}
              className={index === SAMPLE_MONTHS.length - 1 ? 'w-3 bg-foreground' : 'w-3 bg-border'}
              style={{ height: `${height}%` }}
            />
          ))}
        </div>
      </div>
    </Frame>
  );
}

function Line({ label, detail, amount }: { label: string; detail: string; amount: number }) {
  return (
    <div className="flex items-baseline justify-between border-b border-border py-1.5 text-sm">
      <span>
        {label} <span className="text-xs text-muted-foreground">· {detail}</span>
      </span>
      <span className="tabular-nums">{formatMoney(amount)}</span>
    </div>
  );
}
