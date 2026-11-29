import 'server-only';
import { and, eq, isNull } from 'drizzle-orm';
import { db } from '@/lib/db/client';
import { projects } from '@/lib/db/schema';
import { AppError } from '@/lib/errors';

/**
 * Subquery of an account's projects that can still change. Charges and
 * furniture inherit ownership through their project, so every write to them
 * filters on this and is scoped in a single statement; an archived project is
 * read-only until it is restored, so it is left out.
 */
export function activeProjectIds(ownerId: string) {
  return db
    .select({ id: projects.id })
    .from(projects)
    .where(and(eq(projects.ownerId, ownerId), isNull(projects.archivedAt)));
}

export const ARCHIVED_MESSAGE = 'This project is archived. Restore it to make changes.';

/** The owned, active project an insert is about to reference: a 404 or 409 otherwise. */
export async function requireOwnedProject(ownerId: string, projectId: string) {
  const [project] = await db
    .select({
      hourlyRateCents: projects.hourlyRateCents,
      archivedAt: projects.archivedAt,
    })
    .from(projects)
    .where(and(eq(projects.id, projectId), eq(projects.ownerId, ownerId)))
    .limit(1);

  if (!project) throw new AppError('Project not found', 404);
  if (project.archivedAt) throw new AppError(ARCHIVED_MESSAGE, 409);
  return project;
}

export const ITEM_LOCKED_MESSAGE =
  'This item no longer exists, has already been invoiced, or its project is archived.';
