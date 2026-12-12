import 'server-only';
import { randomBytes } from 'node:crypto';
import { and, asc, desc, eq, getTableColumns, isNotNull, isNull, max, sql } from 'drizzle-orm';
import { db } from '@/lib/db/client';
import { charges, furnitureItems, invoices, projects } from '@/lib/db/schema';
import { isUuid } from '@/lib/domain/ids';
import type { ProjectDetail, ProjectListItem, ProjectSummary } from '@/lib/domain/types';
import { AppError } from '@/lib/errors';
import type { ProjectInput } from '@/lib/validators/projects';
import { ARCHIVED_MESSAGE } from './scope';
import { qualified } from './sql';

/** Everything on a project that has not been billed yet. */
const outstandingCents = sql<number>`(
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
    ) - case when ${qualified(furnitureItems.excludeTrade)} then ${qualified(furnitureItems.tradeCents)} else 0 end, 0))
    from ${furnitureItems}
    where ${qualified(furnitureItems.projectId)} = ${qualified(projects.id)} and ${qualified(furnitureItems.invoiceId)} is null
  ), 0)
)`.mapWith(Number);

/**
 * Invoiced and not yet paid, and the overdue part of it. The SQL twin of
 * `invoiceBalance` in lib/domain/standing.ts; keep the two in step.
 */
const awaitingCents = sql<number>`coalesce((
  select sum(${qualified(invoices.totalCents)}) from ${invoices}
  where ${qualified(invoices.projectId)} = ${qualified(projects.id)} and ${qualified(invoices.paidAt)} is null
), 0)`.mapWith(Number);

const overdueCents = sql<number>`coalesce((
  select sum(${qualified(invoices.totalCents)}) from ${invoices}
  where ${qualified(invoices.projectId)} = ${qualified(projects.id)} and ${qualified(invoices.paidAt)} is null
    and ${qualified(invoices.sentAt)} is not null and ${qualified(invoices.dueAt)} < now()
), 0)`.mapWith(Number);

/** Every furniture column the browser may see: not the photo's blob key. */
const { photoPathname, ...furnitureColumns } = getTableColumns(furnitureItems);
/** A short fingerprint of the photo's key, so a new photo gets a new URL. */
const photoVersion = sql<string | null>`left(md5(${photoPathname}), 8)`;

/** How many recent time-entry titles the log flow offers as suggestions. */
const RECENT_TASK_LIMIT = 5;

/** Chores for "Needs attention" (lib/domain/attention.ts). */
const unsentCount = sql<number>`(
  select count(*) from ${invoices}
  where ${qualified(invoices.projectId)} = ${qualified(projects.id)}
    and ${qualified(invoices.sentAt)} is null and ${qualified(invoices.paidAt)} is null
)`.mapWith(Number);

const toOrderCount = sql<number>`(
  select count(*) from ${furnitureItems}
  where ${qualified(furnitureItems.projectId)} = ${qualified(projects.id)}
    and ${qualified(furnitureItems.status)} = 'Pending'
)`.mapWith(Number);

const lateCount = sql<number>`(
  select count(*) from ${furnitureItems}
  where ${qualified(furnitureItems.projectId)} = ${qualified(projects.id)}
    and ${qualified(furnitureItems.status)} <> 'Delivered'
    and ${qualified(furnitureItems.expectedOn)} < current_date
)`.mapWith(Number);

const oldestPendingOn = sql<string | null>`(
  select min(${qualified(charges.date)})::text from ${charges}
  where ${qualified(charges.projectId)} = ${qualified(projects.id)} and ${qualified(charges.invoiceId)} is null
)`;

export class ProjectService {
  constructor(private readonly ownerId: string) {}

  list(): Promise<ProjectListItem[]> {
    return db
      .select({
        ...getTableColumns(projects),
        outstandingCents,
        awaitingCents,
        overdueCents,
        unsentCount,
        toOrderCount,
        lateCount,
        oldestPendingOn,
      })
      .from(projects)
      .where(eq(projects.ownerId, this.ownerId))
      .orderBy(asc(projects.createdAt));
  }

  /** Just enough to find a project: for the command palette on every page. */
  summaries(): Promise<ProjectSummary[]> {
    return db
      .select({
        id: projects.id,
        client: projects.client,
        name: projects.name,
        paint: projects.paint,
        archivedAt: projects.archivedAt,
      })
      .from(projects)
      .where(eq(projects.ownerId, this.ownerId))
      .orderBy(asc(projects.createdAt));
  }

  async get(id: string): Promise<ProjectDetail | null> {
    if (!isUuid(id)) return null;

    const [project] = await db
      .select()
      .from(projects)
      .where(this.isOwned(id))
      .limit(1);
    if (!project) return null;

    const [projectCharges, furniture, recentTasks] = await Promise.all([
      db.select().from(charges).where(eq(charges.projectId, id)),
      db
        .select({ ...furnitureColumns, photoVersion })
        .from(furnitureItems)
        .where(eq(furnitureItems.projectId, id))
        .orderBy(asc(furnitureItems.createdAt)),
      // Billed time too, so a task logged every week stays suggested.
      db
        .select({ title: charges.title })
        .from(charges)
        .where(and(eq(charges.projectId, id), isNotNull(charges.hours)))
        .groupBy(charges.title)
        .orderBy(desc(max(charges.createdAt)))
        .limit(RECENT_TASK_LIMIT),
    ]);

    return {
      ...project,
      charges: projectCharges,
      furniture,
      recentTaskTitles: recentTasks.map((task) => task.title),
    };
  }

  async create(input: ProjectInput): Promise<{ id: string }> {
    const [project] = await db
      .insert(projects)
      .values({ ...input, ownerId: this.ownerId })
      .returning({ id: projects.id });
    return project;
  }

  async update(id: string, input: ProjectInput): Promise<void> {
    const updated = await db
      .update(projects)
      .set(input)
      .where(and(this.isOwned(id), isNull(projects.archivedAt)))
      .returning({ id: projects.id });
    if (updated.length > 0) return;

    const [project] = await db
      .select({ archivedAt: projects.archivedAt })
      .from(projects)
      .where(this.isOwned(id))
      .limit(1);
    if (!project) throw new AppError('Project not found', 404);
    throw new AppError(ARCHIVED_MESSAGE, 409);
  }

  /** Files a project away, or brings it back. Nothing else about it changes. */
  async setArchived(id: string, archived: boolean): Promise<void> {
    const updated = await db
      .update(projects)
      .set({ archivedAt: archived ? new Date() : null })
      .where(this.isOwned(id))
      .returning({ id: projects.id });

    if (updated.length === 0) throw new AppError('Project not found', 404);
  }

  /**
   * Turns the client's read-only page on with a fresh link, or replaces the
   * link (the old one stops working). Allowed on archived projects too: the
   * page shows nothing that can change.
   */
  async shareLink(id: string): Promise<{ token: string }> {
    const token = randomBytes(32).toString('base64url');
    const updated = await db
      .update(projects)
      .set({ shareToken: token })
      .where(this.isOwned(id))
      .returning({ id: projects.id });
    if (updated.length === 0) throw new AppError('Project not found', 404);
    return { token };
  }

  /** Turns the client page off; its link stops working at once. */
  async stopSharing(id: string): Promise<void> {
    const updated = await db
      .update(projects)
      .set({ shareToken: null })
      .where(this.isOwned(id))
      .returning({ id: projects.id });
    if (updated.length === 0) throw new AppError('Project not found', 404);
  }

  private isOwned(id: string) {
    return and(eq(projects.id, id), eq(projects.ownerId, this.ownerId));
  }
}
