import 'server-only';
import { cache } from 'react';
import { notFound } from 'next/navigation';
import { getServices } from '@/lib/services';

/** One read per request, however many of the route's files ask for it. */
const getProject = cache(async (id: string) => {
  const services = await getServices();
  return { project: await services.projects.get(id), services };
});

/** The route's project and the account's services, or the not-found page. */
export async function loadProject(params: Promise<{ id: string }>) {
  const { id } = await params;
  const { project, services } = await getProject(id);
  if (!project) notFound();

  return { project, services };
}
