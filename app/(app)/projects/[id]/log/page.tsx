import { parseLogType } from '@/components/features/projects/log/log-types';
import { ArchivedNotice } from '@/components/features/projects/RestoreProject';
import { ProjectLog } from '@/components/features/projects/log/ProjectLog';
import { FlowPanel } from '@/components/layout/FlowPanel';
import { loadProject } from '../load-project';

export default async function ProjectLogPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ type?: string }>;
}) {
  const { project } = await loadProject(params);
  const { type } = await searchParams;

  return (
    <FlowPanel
      title="Add"
      closeHref={`/projects/${project.id}`}
      paint={project.paint}
    >
      {project.archivedAt ? (
        <ArchivedNotice project={project} closeHref={`/projects/${project.id}`} />
      ) : (
        <ProjectLog project={project} initialType={parseLogType(type)} />
      )}
    </FlowPanel>
  );
}
