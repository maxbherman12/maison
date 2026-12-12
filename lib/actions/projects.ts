'use server';

import { IdSchema } from '@/lib/validators/fields';
import { ProjectSchema } from '@/lib/validators/projects';
import type { ActionResult } from './result';
import { runAction } from './run-action';

export async function createProject(
  input: unknown
): Promise<ActionResult<{ id: string }>> {
  return runAction(({ projects }) => projects.create(ProjectSchema.parse(input)));
}

export async function updateProject(
  id: unknown,
  input: unknown
): Promise<ActionResult> {
  return runAction(({ projects }) =>
    projects.update(IdSchema.parse(id), ProjectSchema.parse(input))
  );
}

/** Files a project away; a timer running on it stops, since it can take no more time. */
export async function archiveProject(id: unknown): Promise<ActionResult> {
  return runAction(async ({ projects, timer }) => {
    const projectId = IdSchema.parse(id);
    await projects.setArchived(projectId, true);
    await timer.clearFor(projectId);
  });
}

export async function restoreProject(id: unknown): Promise<ActionResult> {
  return runAction(({ projects }) => projects.setArchived(IdSchema.parse(id), false));
}

/** Turns the client page on, or replaces its link. */
export async function shareProject(id: unknown): Promise<ActionResult<{ token: string }>> {
  return runAction(({ projects }) => projects.shareLink(IdSchema.parse(id)));
}

export async function stopSharingProject(id: unknown): Promise<ActionResult> {
  return runAction(({ projects }) => projects.stopSharing(IdSchema.parse(id)));
}
