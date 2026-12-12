'use client';

import { ViewTransition, type ReactNode } from 'react';
import { useIsDesktop } from '@/components/ui/use-is-desktop';

/**
 * Names a project's paint so a phone navigation can morph it: the list
 * stripe grows into the loading wall, which hands over to the real wall.
 * Desktop shows the sidebar stripe and the wall together, and duplicate names
 * would cancel the transition, so there the paint glides instead (`PaintPane`).
 */
export function WallTransition({
  id,
  enabled = true,
  children,
}: {
  id: string;
  /**
   * Off for copies that are mounted but hidden on phones (the desktop
   * sidebar, the desktop default project), since a name may appear only once.
   */
  enabled?: boolean;
  children: ReactNode;
}) {
  const isDesktop = useIsDesktop();
  if (isDesktop || !enabled) return children;

  return (
    <ViewTransition name={`wall-${id}`} share="wall-morph" default="none">
      {children}
    </ViewTransition>
  );
}
