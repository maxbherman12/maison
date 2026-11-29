import 'server-only';
import { and, asc, eq, getTableColumns, isNull, sql } from 'drizzle-orm';
import { db } from '@/lib/db/client';
import { charges, furnitureItems, invoices, projects } from '@/lib/db/schema';
import { isUuid } from '@/lib/domain/ids';
import type { ProjectDetail, ProjectListItem } from '@/lib/domain/types';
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

export class ProjectService {
  constructor(private readonly ownerId: string) {}

  list(): Promise<ProjectListItem[]> {
    return db
      .select({
        ...getTableColumns(projects),
        outstandingCents,
        awaitingCents,
        overdueCents,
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

    const [projectCharges, furniture] = await Promise.all([
      db.select().from(charges).where(eq(charges.projectId, id)),
      db
        .select()
        .from(furnitureItems)
        .where(eq(furnitureItems.projectId, id))
        .orderBy(asc(furnitureItems.createdAt)),
    ]);

    return { ...project, charges: projectCharges, furniture };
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

  private isOwned(id: string) {
    return and(eq(projects.id, id), eq(projects.ownerId, this.ownerId));
  }
}
