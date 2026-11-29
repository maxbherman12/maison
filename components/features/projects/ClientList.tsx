'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { Plus } from 'lucide-react';
import { useGuide } from '@/components/features/guide/GuideProvider';
import { formatMoneyWhole } from '@/lib/domain/money';
import { PAINTS } from '@/lib/domain/paints';
import { projectStanding } from '@/lib/domain/standing';
import type { ProjectListItem } from '@/lib/domain/types';
import { cn } from '@/lib/utils';
import { buttonVariants } from '@/components/ui/button';

/** Every project and where its money stands. The whole list on phones, a sidebar on desktop. */
export function ClientList({ projects }: { projects: ProjectListItem[] }) {
  const { id } = useParams<{ id?: string }>();
  const activeId = id ?? projects[0]?.id;
  const { openGuide } = useGuide();

  return (
    <>
      <div className="flex shrink-0 items-center justify-between px-6 pt-1 pb-2 md:px-5.5 md:pt-3 md:pb-3">
        <h1 className="text-label font-medium text-foreground">Projects</h1>
        <Link
          href="/projects/new"
          className={cn(buttonVariants({ variant: 'outline', size: 'sm' }), 'max-md:h-11')}
        >
          <Plus aria-hidden="true" />
          New project
        </Link>
      </div>

      {projects.length === 0 ? (
        <div className="px-6 py-8 text-muted-foreground md:px-5.5">
          <p>No projects yet. Add your first one to get started.</p>
          <button
            type="button"
            onClick={openGuide}
            className="mt-2 inline-flex min-h-11 items-center text-label text-foreground underline underline-offset-3"
          >
            See how Maison works
          </button>
        </div>
      ) : (
        <ul className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 md:px-2.5">
          {projects.map((project, index) => (
            <li
              key={project.id}
              className="motion-safe:animate-rise"
              style={{ animationDelay: `${Math.min(index, 9) * 50}ms` }}
            >
              <Link
                href={`/projects/${project.id}`}
                aria-current={project.id === id ? 'page' : undefined}
                className={cn(
                  'flex min-h-[62px] items-center gap-3.5 py-1.5 transition-colors md:px-3 md:hover:bg-muted',
                  project.id === activeId && 'md:bg-muted'
                )}
              >
                <span
                  aria-hidden="true"
                  className="h-11 w-3.5 shrink-0"
                  style={{ background: PAINTS[project.paint].color }}
                />
                <span className="min-w-0 flex-1">
                  <span className="line-clamp-2 block font-serif text-name break-words md:text-title">
                    {project.client}
                  </span>
                  <span className="block truncate text-label text-muted-foreground">
                    {project.name}
                  </span>
                </span>
                <RowStanding project={project} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

/** The row's money: what to invoice, what to collect, or nothing owed. */
function RowStanding({ project }: { project: ProjectListItem }) {
  const standing = projectStanding(project);

  if (standing.kind === 'paid') {
    return (
      <span className="shrink-0 text-label text-muted-foreground">
        {standing.label}
      </span>
    );
  }

  const overdue = standing.kind === 'awaiting' && standing.overdueCents > 0;

  return (
    <span className="shrink-0 text-right tabular-nums">
      {formatMoneyWhole(standing.amountCents)}
      <span
        className={cn(
          'flex items-center justify-end gap-1.5 text-label',
          overdue ? 'text-destructive' : 'text-muted-foreground'
        )}
      >
        {overdue && <i className="size-2 bg-destructive" aria-hidden="true" />}
        {overdue
          ? `${formatMoneyWhole(standing.overdueCents)} overdue`
          : standing.kind === 'ready'
            ? 'to invoice'
            : 'awaiting'}
      </span>
    </span>
  );
}
