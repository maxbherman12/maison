import { ClientList } from '@/components/features/projects/ClientList';
import { FirstProject } from '@/components/features/projects/FirstProject';
import { ProjectOverview } from '@/components/features/projects/ProjectOverview';
import { getServices } from '@/lib/services';

/** The project list on phones. On desktop the sidebar has it, so open the first project. */
export default async function ProjectsPage() {
  const services = await getServices();
  const projects = await services.projects.list();

  const first = projects[0] && (await services.projects.get(projects[0].id));
  const invoices = first ? await services.invoices.list(first.id) : [];

  return (
    <>
      <div className="flex min-h-0 flex-1 flex-col md:hidden">
        <ClientList projects={projects} />
      </div>
      <div className="hidden min-h-0 flex-1 flex-col md:flex">
        {first ? (
          <ProjectOverview project={first} invoices={invoices} />
        ) : (
          <FirstProject />
        )}
      </div>
    </>
  );
}
