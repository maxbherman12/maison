'use client';

import type { ReactNode } from 'react';
import { useParams } from 'next/navigation';
import { paintStyle } from '@/lib/domain/paints';
import { defaultProjectId } from '@/lib/domain/projects';
import type { Project } from '@/lib/domain/types';

/**
 * The pane beside the project sidebar. It stays mounted while projects change
 * and wears the open project's paint, so the wall glides from one colour to
 * the next (see `.paint-glide` in globals.css) the moment a project is chosen,
 * even while it is still loading.
 */
export function PaintPane({
  projects,
  children,
}: {
  projects: Pick<Project, 'id' | 'paint' | 'archivedAt'>[];
  children: ReactNode;
}) {
  const { id } = useParams<{ id?: string }>();
  const shownId = id ?? defaultProjectId(projects);
  const paint = projects.find((project) => project.id === shownId)?.paint;

  return (
    <div
      data-paint-pane
      style={paint ? paintStyle(paint) : undefined}
      className="paint-glide flex min-h-0 min-w-0 flex-col"
    >
      {children}
    </div>
  );
}
