import type { Project } from './types';

/**
 * The project desktop opens when none is chosen: the first active one, or
 * the first archived one if everything is archived.
 */
export function defaultProjectId(
  projects: readonly Pick<Project, 'id' | 'archivedAt'>[]
): string | undefined {
  return (projects.find((project) => !project.archivedAt) ?? projects[0])?.id;
}
