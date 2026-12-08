import { FirstProject } from '@/components/features/projects/FirstProject';
import { ProjectOverview } from '@/components/features/projects/ProjectOverview';
import { defaultProjectId } from '@/lib/domain/projects';
import type { ProjectListItem } from '@/lib/domain/types';
import { getServices } from '@/lib/services';

/**
 * What desktop shows with no project chosen: the first active project, or the
 * first-run panel. Also sits behind the New project drawer, so the drawer
 * opens over the same page Cancel returns to.
 */
export async function DefaultProject({ projects }: { projects: ProjectListItem[] }) {
  const services = await getServices();
  const firstId = defaultProjectId(projects);
  const first = firstId && (await services.projects.get(firstId));
  if (!first) return <FirstProject />;

  return (
    <ProjectOverview project={first} invoices={await services.invoices.list(first.id)} />
  );
}
