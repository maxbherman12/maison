import type { Viewport } from 'next';
import { PAINTS } from '@/lib/domain/paints';
import { loadProject } from './load-project';

/**
 * On phones the project's wall reaches the top of the screen, so the status
 * bar wears its paint. Flows open on their own routes and keep it white.
 */
export async function generateViewport({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Viewport> {
  const { project } = await loadProject(params);
  return { themeColor: PAINTS[project.paint].color };
}

/** The overview itself lives in the layout, so flows can open over it. */
export default function ProjectPage() {
  return null;
}
