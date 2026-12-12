import { ClientList } from '@/components/features/projects/ClientList';
import { getServices } from '@/lib/services';
import { DefaultProject } from './default-project';

/** The project list on phones. On desktop the sidebar has it, so open the first project. */
export default async function ProjectsPage() {
  const services = await getServices();
  const projects = await services.projects.list();

  return (
    <>
      <div className="flex min-h-0 flex-1 flex-col md:hidden">
        <ClientList morph projects={projects} />
      </div>
      <div className="hidden min-h-0 flex-1 flex-col md:flex">
        <DefaultProject projects={projects} />
      </div>
    </>
  );
}
