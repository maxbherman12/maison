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
  searchParams: Promise<{ type?: string; timer?: string }>;
}) {
  const { project, services } = await loadProject(params);
  const { type, timer: fromTimer } = await searchParams;
  // Stopping the timer lands here; it only counts if it is on this project.
  const timer = fromTimer === '1' ? await services.timer.get() : null;
  const timerStartedAt = timer?.projectId === project.id ? timer.startedAt : undefined;

  return (
    <FlowPanel
      title="Add"
      closeHref={`/projects/${project.id}`}
      paint={project.paint}
    >
      {project.archivedAt ? (
        <ArchivedNotice project={project} closeHref={`/projects/${project.id}`} />
      ) : (
        <ProjectLog
          project={project}
          initialType={timerStartedAt ? 'hours' : parseLogType(type)}
          timerStartedAt={timerStartedAt}
        />
      )}
    </FlowPanel>
  );
}
