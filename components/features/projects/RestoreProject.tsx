'use client';

import { restoreProject } from '@/lib/actions/projects';
import { useAction } from '@/lib/actions/use-action';
import type { Project } from '@/lib/domain/types';
import { FlowBack, FlowBody, FlowFooter } from '@/components/layout/FlowPanel';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';

/**
 * Brings an archived project back. The action revalidates the app, so the
 * page it sits on re-renders as the active project without navigating.
 */
export function RestoreProjectButton({
  projectId,
  variant = 'default',
  className,
}: {
  projectId: string;
  variant?: 'default' | 'onPaint';
  className?: string;
}) {
  const { run, pending, error } = useAction();

  return (
    <>
      <Button
        type="button"
        size="xl"
        variant={variant}
        disabled={pending}
        onClick={() => run(() => restoreProject(projectId))}
        className={className}
      >
        {pending ? 'Restoring…' : 'Restore project'}
      </Button>
      {error && <Alert className="mt-2">{error}</Alert>}
    </>
  );
}

/** What a flow shows instead of its form while the project is archived. */
export function ArchivedNotice({
  project,
  closeHref,
}: {
  project: Pick<Project, 'id' | 'client'>;
  closeHref: string;
}) {
  return (
    <>
      <FlowBody>
        <div>
          <FlowBack href={closeHref} />
        </div>
        <h2 className="pt-3 pb-2.5 font-serif text-heading font-normal">
          {project.client} is archived
        </h2>
        <p className="text-muted-foreground">
          Archived projects are read-only. Restore it to add work, invoice, or make
          other changes.
        </p>
      </FlowBody>
      <FlowFooter>
        <RestoreProjectButton projectId={project.id} />
      </FlowFooter>
    </>
  );
}
