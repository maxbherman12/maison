import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  date,
  index,
  integer,
  primaryKey,
  numeric,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { BILLABLE_KINDS } from '../domain/billing';
import { FURNITURE_STATUSES } from '../domain/furniture';
import { PAINT_NAMES } from '../domain/paints';
import { NOTIFICATION_CHANNELS } from '../domain/notifications';
import { MAX_MARKUP_BPS } from '../domain/pricing';
import { MAX_UNBILLED_AFTER_DAYS } from '../domain/settings';
import { user } from './auth-schema';

const timestamptz = (name: string) => timestamp(name, { withTimezone: true });
const createdAt = () => timestamptz('created_at').notNull().defaultNow();

export const furnitureStatus = pgEnum('furniture_status', FURNITURE_STATUSES);
export const billableKind = pgEnum('billable_kind', BILLABLE_KINDS);
export const paint = pgEnum('paint', PAINT_NAMES);
// Retired: there is one invoice design now. Kept until main no longer reads
// these columns; dropping them is the follow-up in
// .agents/plans/2026-12-13-invoice-redesign.md.
export const invoiceStyle = pgEnum('invoice_style', ['gallery', 'ledger', 'atelier']);
export const notificationChannel = pgEnum('notification_channel', NOTIFICATION_CHANNELS);

/**
 * Per-account preferences: business details, invoice terms, and defaults. The
 * row is optional; `SettingsService` falls back to `DEFAULT_SETTINGS`.
 */
export const accountSettings = pgTable(
  'account_settings',
  {
    ownerId: uuid('owner_id')
      .primaryKey()
      .references(() => user.id, { onDelete: 'cascade' }),
    companyName: text('company_name').notNull().default(''),
    businessAddress: text('business_address').notNull().default(''),
    businessEmail: text('business_email').notNull().default(''),
    businessPhone: text('business_phone').notNull().default(''),
    defaultHourlyRateCents: integer('default_hourly_rate_cents'),
    // Retired, unused (see `invoiceStyle`).
    invoiceStyle: invoiceStyle('invoice_style').notNull().default('gallery'),
    paymentTermsDays: integer('payment_terms_days').notNull().default(14),
    paymentNote: text('payment_note').notNull().default(''),
    // Which alerts the bell shows, and whether new ones are also emailed.
    overdueAlerts: boolean('overdue_alerts').notNull().default(true),
    unbilledAlerts: boolean('unbilled_alerts').notNull().default(true),
    unbilledAfterDays: integer('unbilled_after_days').notNull().default(30),
    emailDigest: boolean('email_digest').notNull().default(true),
    // When the designer first closed the "How Maison works" guide.
    guideSeenAt: timestamptz('guide_seen_at'),
    // True when this designer's clients pay vendors directly, so furniture bills
    // only the markup. No UI yet: set it in Postgres.
    excludeTrade: boolean('exclude_trade').notNull().default(false),
    updatedAt: timestamptz('updated_at')
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    check(
      'account_settings_payment_terms_valid',
      sql`${table.paymentTermsDays} between 0 and 365`
    ),
    check(
      'account_settings_unbilled_after_days_valid',
      sql`${table.unbilledAfterDays} between 1 and ${sql.raw(String(MAX_UNBILLED_AFTER_DAYS))}`
    ),
    check(
      'account_settings_hourly_rate_positive',
      sql`${table.defaultHourlyRateCents} is null or ${table.defaultHourlyRateCents} > 0`
    ),
  ]
);

export const projects = pgTable(
  'projects',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    ownerId: uuid('owner_id')
      .notNull()
      .references(() => user.id, { onDelete: 'restrict' }),
    client: text('client').notNull(),
    name: text('name').notNull(),
    address: text('address').notNull().default(''),
    clientEmail: text('client_email').notNull().default(''),
    clientPhone: text('client_phone').notNull().default(''),
    hourlyRateCents: integer('hourly_rate_cents').notNull(),
    // Default markup on this project's furniture, in basis points.
    markupBps: integer('markup_bps').notNull().default(0),
    paint: paint('paint').notNull().default('verdigris'),
    // The unguessable key of the client's read-only page (/c/<token>). Null
    // while the page is off; replacing it kills the old link.
    shareToken: text('share_token'),
    createdAt: createdAt(),
    // Set when the designer files a finished project away. Archived projects
    // keep their invoices and still count in Earnings.
    archivedAt: timestamptz('archived_at'),
  },
  (table) => [
    index('projects_owner_id_idx').on(table.ownerId),
    uniqueIndex('projects_share_token_unique').on(table.shareToken),
    check('projects_hourly_rate_positive', sql`${table.hourlyRateCents} > 0`),
    check(
      'projects_markup_valid',
      sql`${table.markupBps} between 0 and ${sql.raw(String(MAX_MARKUP_BPS))}`
    ),
  ]
);

export const invoices = pgTable(
  'invoices',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    // Denormalised from the project so invoice lookups, including the PDF
    // route, are scoped without a join.
    ownerId: uuid('owner_id')
      .notNull()
      .references(() => user.id, { onDelete: 'restrict' }),
    projectId: uuid('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'restrict' }),
    number: integer('number').notNull(),
    // Bill-to details as printed on the PDF, so later project edits cannot
    // make the invoice page disagree with the document that was sent.
    clientName: text('client_name').notNull(),
    projectName: text('project_name').notNull(),
    address: text('address').notNull(),
    // Retired, unused (see `invoiceStyle`).
    style: invoiceStyle('style').notNull().default('gallery'),
    // The sender, snapshotted for the same reason.
    fromName: text('from_name').notNull().default(''),
    fromDetails: text('from_details').notNull().default(''),
    paymentNote: text('payment_note').notNull().default(''),
    totalCents: integer('total_cents').notNull(),
    pathname: text('pathname').notNull(),
    createdAt: createdAt(),
    sentAt: timestamptz('sent_at'),
    dueAt: timestamptz('due_at'),
    paidAt: timestamptz('paid_at'),
  },
  (table) => [
    index('invoices_project_id_idx').on(table.projectId),
    uniqueIndex('invoices_owner_number_unique').on(table.ownerId, table.number),
    check('invoices_total_positive', sql`${table.totalCents} > 0`),
  ]
);

export const invoiceLineItems = pgTable(
  'invoice_line_items',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    invoiceId: uuid('invoice_id')
      .notNull()
      .references(() => invoices.id, { onDelete: 'cascade' }),
    kind: billableKind('kind').notNull(),
    sourceId: uuid('source_id').notNull(),
    title: text('title').notNull(),
    amountCents: integer('amount_cents').notNull(),
    // What the designer paid (trade) on furniture lines; null otherwise.
    costCents: integer('cost_cents'),
    // As printed: the work's date on time and charge lines, and the trade fee
    // (effective markup) on furniture lines. Null where it does not apply.
    date: date('date', { mode: 'string' }),
    markupBps: integer('markup_bps'),
    position: integer('position').notNull(),
  },
  (table) => [
    uniqueIndex('invoice_line_items_source_unique').on(
      table.invoiceId,
      table.sourceId
    ),
    check('invoice_line_items_amount_valid', sql`${table.amountCents} >= 0`),
    check(
      'invoice_line_items_cost_valid',
      sql`${table.costCents} is null or ${table.costCents} >= 0`
    ),
  ]
);

/**
 * Billable work on a project. `hours` is set for logged time and null for a
 * flat one-off charge. `invoice_id` is null until the charge is billed.
 */
export const charges = pgTable(
  'charges',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    projectId: uuid('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    date: date('date', { mode: 'string' }).notNull(),
    hours: numeric('hours', { precision: 7, scale: 2, mode: 'number' }),
    amountCents: integer('amount_cents').notNull(),
    invoiceId: uuid('invoice_id').references(() => invoices.id, {
      onDelete: 'restrict',
    }),
    createdAt: createdAt(),
  },
  (table) => [
    index('charges_project_id_idx').on(table.projectId),
    index('charges_invoice_id_idx').on(table.invoiceId),
    check('charges_hours_positive', sql`${table.hours} is null or ${table.hours} > 0`),
    check('charges_amount_valid', sql`${table.amountCents} >= 0`),
  ]
);

export const furnitureItems = pgTable(
  'furniture_items',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    projectId: uuid('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    vendor: text('vendor').notNull().default(''),
    retailCents: integer('retail_cents').notNull(),
    tradeCents: integer('trade_cents').notNull(),
    // Overrides the project markup for this piece. Null inherits it.
    markupBps: integer('markup_bps'),
    // A fixed price that beats any markup while pending; once invoiced, the
    // price that was billed.
    clientPriceCents: integer('client_price_cents'),
    // Whether the client paid trade. Null while pending follows the account
    // setting; invoicing freezes it, like the client price.
    excludeTrade: boolean('exclude_trade'),
    link: text('link').notNull().default(''),
    tags: text('tags').array().notNull().default(sql`'{}'::text[]`),
    notes: text('notes').notNull().default(''),
    status: furnitureStatus('status').notNull().default('Pending'),
    // Where it goes in the home, for grouping the list. '' when not said.
    room: text('room').notNull().default(''),
    // When the vendor says it will arrive.
    expectedOn: date('expected_on', { mode: 'string' }),
    // The blob key of the piece's photo. Never sent to the browser.
    photoPathname: text('photo_pathname'),
    invoiceId: uuid('invoice_id').references(() => invoices.id, {
      onDelete: 'restrict',
    }),
    createdAt: createdAt(),
  },
  (table) => [
    index('furniture_items_project_id_idx').on(table.projectId),
    index('furniture_items_invoice_id_idx').on(table.invoiceId),
    check(
      'furniture_items_prices_valid',
      sql`${table.retailCents} >= 0 and ${table.tradeCents} >= 0`
    ),
    check(
      'furniture_items_markup_valid',
      sql`${table.markupBps} is null or ${table.markupBps} between 0 and ${sql.raw(String(MAX_MARKUP_BPS))}`
    ),
    check(
      'furniture_items_client_price_valid',
      sql`${table.clientPriceCents} is null or ${table.clientPriceCents} >= 0`
    ),
    check(
      'furniture_items_exclude_trade_frozen',
      sql`${table.invoiceId} is null or ${table.excludeTrade} is not null`
    ),
  ]
);

/**
 * Alerts the designer dismissed. The key encodes the state that raised the
 * alert, so a dismissal stops matching once that state changes.
 */
export const notificationDismissals = pgTable(
  'notification_dismissals',
  {
    ownerId: uuid('owner_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    key: text('key').notNull(),
    createdAt: createdAt(),
  },
  (table) => [primaryKey({ columns: [table.ownerId, table.key] })]
);

/** Alerts already delivered outside the app, once per channel. */
export const notificationDeliveries = pgTable(
  'notification_deliveries',
  {
    ownerId: uuid('owner_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    key: text('key').notNull(),
    channel: notificationChannel('channel').notNull(),
    deliveredAt: timestamptz('delivered_at').notNull().defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.ownerId, table.key, table.channel] })]
);
