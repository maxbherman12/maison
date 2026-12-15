import 'server-only';
import { sql } from 'drizzle-orm';
import { accountSettings, charges, furnitureItems, invoices, projects } from '@/lib/db/schema';
import { qualified } from './sql';

/**
 * Correlated money aggregates over a row of `projects`. Use them in a select
 * whose FROM is `projects`; every column is `qualified()` so the subqueries
 * cannot resolve against their own tables.
 */

/**
 * Whether the project's owner has clients pay vendors directly. Lives on the
 * account, read here so pending pieces can follow it.
 */
export const accountExcludesTrade = sql<boolean>`coalesce((
  select ${qualified(accountSettings.excludeTrade)} from ${accountSettings}
  where ${qualified(accountSettings.ownerId)} = ${qualified(projects.ownerId)}
), false)`;

/** Everything on a project that has not been billed yet. */
export const outstandingCents = sql<number>`(
  coalesce((
    select sum(${qualified(charges.amountCents)}) from ${charges}
    where ${qualified(charges.projectId)} = ${qualified(projects.id)} and ${qualified(charges.invoiceId)} is null
  ), 0) + coalesce((
    -- The SQL twin of furnitureBilledCents in lib/domain/pricing.ts.
    select sum(greatest(coalesce(
      ${qualified(furnitureItems.clientPriceCents)},
      (${qualified(furnitureItems.tradeCents)}::bigint
        * (10000 + coalesce(${qualified(furnitureItems.markupBps)}, ${qualified(projects.markupBps)}))
        + 5000) / 10000
    ) - case when coalesce(${qualified(furnitureItems.excludeTrade)}, ${accountExcludesTrade})
      then ${qualified(furnitureItems.tradeCents)} else 0 end, 0))
    from ${furnitureItems}
    where ${qualified(furnitureItems.projectId)} = ${qualified(projects.id)} and ${qualified(furnitureItems.invoiceId)} is null
  ), 0)
)`.mapWith(Number);

/**
 * Invoiced and not yet paid, and the overdue part of it. The SQL twin of
 * `invoiceBalance` in lib/domain/standing.ts; keep the two in step.
 */
export const awaitingCents = sql<number>`coalesce((
  select sum(${qualified(invoices.totalCents)}) from ${invoices}
  where ${qualified(invoices.projectId)} = ${qualified(projects.id)} and ${qualified(invoices.paidAt)} is null
), 0)`.mapWith(Number);

export const overdueCents = sql<number>`coalesce((
  select sum(${qualified(invoices.totalCents)}) from ${invoices}
  where ${qualified(invoices.projectId)} = ${qualified(projects.id)} and ${qualified(invoices.paidAt)} is null
    and ${qualified(invoices.sentAt)} is not null and ${qualified(invoices.dueAt)} < now()
), 0)`.mapWith(Number);
