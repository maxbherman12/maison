import 'server-only';
import { and, asc, eq, gt, inArray, isNotNull, isNull, lt, sql } from 'drizzle-orm';
import { db } from '@/lib/db/client';
import {
  charges,
  furnitureItems,
  invoices,
  notificationDeliveries,
  notificationDismissals,
  projects,
} from '@/lib/db/schema';
import {
  buildNotifications,
  type Notification,
  type NotificationChannel,
  type OverdueInvoiceFact,
  type UnbilledProjectFact,
} from '@/lib/domain/notifications';
import { outstandingCents } from './balances';
import type { SettingsService } from './settings';
import { qualified } from './sql';

/** When the oldest uninvoiced charge or piece on the project was logged. */
const oldestPendingAt = sql`least(
  (select min(${qualified(charges.createdAt)}) from ${charges}
    where ${qualified(charges.projectId)} = ${qualified(projects.id)} and ${qualified(charges.invoiceId)} is null),
  (select min(${qualified(furnitureItems.createdAt)}) from ${furnitureItems}
    where ${qualified(furnitureItems.projectId)} = ${qualified(projects.id)} and ${qualified(furnitureItems.invoiceId)} is null)
)`;

const lastInvoice = (column: typeof invoices.id | typeof invoices.createdAt) => sql`(
  select ${qualified(column)} from ${invoices}
  where ${qualified(invoices.projectId)} = ${qualified(projects.id)}
  order by ${qualified(invoices.createdAt)} desc limit 1
)`;

export class NotificationService {
  constructor(
    private readonly ownerId: string,
    private readonly settings: SettingsService
  ) {}

  /** The account's alerts, without the ones it dismissed. */
  async list(now: Date = new Date()): Promise<Notification[]> {
    const [settings, overdue, unbilled, dismissed] = await Promise.all([
      this.settings.get(),
      this.overdueInvoices(now),
      this.unbilledProjects(),
      db
        .select({ key: notificationDismissals.key })
        .from(notificationDismissals)
        .where(eq(notificationDismissals.ownerId, this.ownerId)),
    ]);

    const hidden = new Set(dismissed.map((row) => row.key));
    return buildNotifications({ overdue, unbilled, settings, now }).filter(
      (notification) => !hidden.has(notification.key)
    );
  }

  /** Hides an alert until the state behind its key changes. */
  async dismiss(key: string): Promise<void> {
    await db
      .insert(notificationDismissals)
      .values({ ownerId: this.ownerId, key })
      .onConflictDoNothing();
  }

  /**
   * Records `keys` as delivered on `channel` and returns the ones that were
   * not already. Claiming before sending keeps overlapping runs from sending
   * the same alert twice.
   */
  async claimUndelivered(channel: NotificationChannel, keys: string[]): Promise<string[]> {
    if (keys.length === 0) return [];
    const claimed = await db
      .insert(notificationDeliveries)
      .values(keys.map((key) => ({ ownerId: this.ownerId, key, channel })))
      .onConflictDoNothing()
      .returning({ key: notificationDeliveries.key });
    return claimed.map((row) => row.key);
  }

  /** Undoes a claim whose delivery failed, so the next run retries it. */
  async releaseDeliveries(channel: NotificationChannel, keys: string[]): Promise<void> {
    if (keys.length === 0) return;
    await db
      .delete(notificationDeliveries)
      .where(
        and(
          eq(notificationDeliveries.ownerId, this.ownerId),
          eq(notificationDeliveries.channel, channel),
          inArray(notificationDeliveries.key, keys)
        )
      );
  }

  /** Sent, unpaid, and past due, archived projects included. */
  private async overdueInvoices(now: Date): Promise<OverdueInvoiceFact[]> {
    const rows = await db
      .select({
        invoiceId: invoices.id,
        number: invoices.number,
        projectId: projects.id,
        client: projects.client,
        paint: projects.paint,
        totalCents: invoices.totalCents,
        dueAt: invoices.dueAt,
      })
      .from(invoices)
      .innerJoin(projects, eq(projects.id, invoices.projectId))
      .where(
        and(
          eq(invoices.ownerId, this.ownerId),
          isNull(invoices.paidAt),
          isNotNull(invoices.sentAt),
          lt(invoices.dueAt, now)
        )
      )
      .orderBy(asc(invoices.dueAt));

    return rows.flatMap(({ dueAt, ...row }) => (dueAt ? [{ ...row, dueAt }] : []));
  }

  /** Active projects with something waiting to be invoiced. */
  private async unbilledProjects(): Promise<UnbilledProjectFact[]> {
    const rows = await db
      .select({
        projectId: projects.id,
        client: projects.client,
        paint: projects.paint,
        outstandingCents,
        // Decoded like the timestamp columns they read; null passes through.
        oldestPendingAt: oldestPendingAt.mapWith(charges.createdAt),
        lastInvoiceId: lastInvoice(invoices.id),
        lastInvoiceAt: lastInvoice(invoices.createdAt).mapWith(invoices.createdAt),
      })
      .from(projects)
      .where(
        and(
          eq(projects.ownerId, this.ownerId),
          isNull(projects.archivedAt),
          gt(outstandingCents, 0)
        )
      );

    return rows.flatMap((row) => {
      const oldest = row.oldestPendingAt as Date | null;
      if (!oldest) return [];
      return [
        {
          ...row,
          oldestPendingAt: oldest,
          lastInvoiceId: (row.lastInvoiceId as string | null) ?? null,
          lastInvoiceAt: (row.lastInvoiceAt as Date | null) ?? null,
        },
      ];
    });
  }
}
