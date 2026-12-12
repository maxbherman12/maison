'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ChevronRight, Plus } from 'lucide-react';
import { useGuide } from '@/components/features/guide/GuideProvider';
import { needsAttention } from '@/lib/domain/attention';
import { formatMoneyWhole } from '@/lib/domain/money';
import { PAINTS } from '@/lib/domain/paints';
import { defaultProjectId } from '@/lib/domain/projects';
import { projectStanding } from '@/lib/domain/standing';
import type { ProjectListItem } from '@/lib/domain/types';
import { cn } from '@/lib/utils';
import { TimingBadge } from '@/components/features/timer/TimerControl';
import { buttonVariants } from '@/components/ui/button';
import { AttentionList } from './AttentionList';
import { WallTransition } from './WallTransition';

/** Every project and where its money stands. The whole list on phones, a sidebar on desktop. */
export function ClientList({
  projects,
  morph = false,
}: {
  projects: ProjectListItem[];
  /** The phone list: its stripes grow into the project's wall. */
  morph?: boolean;
}) {
  const { id } = useParams<{ id?: string }>();
  const active = projects.filter((project) => !project.archivedAt);
  const archived = projects.filter((project) => project.archivedAt);
  // With no project open, desktop shows the first active one (see projects/page.tsx).
  const shownId = id ?? defaultProjectId(projects);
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
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 pb-4 md:px-2.5">
          <AttentionList lines={needsAttention(projects)} />
          <ul>
            {active.map((project, index) => (
              <ProjectRow
                key={project.id}
                project={project}
                index={index}
                current={project.id === id}
                shown={project.id === shownId}
                morph={morph}
              />
            ))}
          </ul>
          {archived.length > 0 && (
            <details className="group/archived mt-3 border-t border-border pt-1" open={archived.some((project) => project.id === id) || undefined}>
              <summary className="flex min-h-11 cursor-pointer list-none items-center gap-1.5 text-label text-muted-foreground md:px-3 [&::-webkit-details-marker]:hidden">
                <ChevronRight
                  className="size-3.5 transition-transform group-open/archived:rotate-90"
                  aria-hidden="true"
                />
                Archived · {archived.length}
              </summary>
              <ul className="opacity-70">
                {archived.map((project, index) => (
                  <ProjectRow
                    key={project.id}
                    project={project}
                    index={index}
                    current={project.id === id}
                    shown={project.id === shownId}
                    morph={morph}
                  />
                ))}
              </ul>
            </details>
          )}
        </div>
      )}
    </>
  );
}

function ProjectRow({
  project,
  index,
  current,
  shown,
  morph,
}: {
  project: ProjectListItem;
  morph: boolean;
  index: number;
  /** The open route's project. */
  current: boolean;
  /** Highlighted on desktop: the current one, or the default. */
  shown: boolean;
}) {
  return (
    <li
      className="motion-safe:animate-rise"
      style={{ animationDelay: `${Math.min(index, 9) * 50}ms` }}
    >
      <Link
        href={`/projects/${project.id}`}
        aria-current={current ? 'page' : undefined}
        className={cn(
          'flex min-h-[62px] items-center gap-3.5 py-1.5 transition-colors md:px-3 md:hover:bg-muted',
          shown && 'md:bg-muted'
        )}
      >
        <WallTransition id={project.id} enabled={morph}>
          <span
            aria-hidden="true"
            className="h-11 w-3.5 shrink-0"
            style={{ background: PAINTS[project.paint].color }}
          />
        </WallTransition>
        <span className="min-w-0 flex-1">
          <span className="line-clamp-2 block font-serif text-name break-words md:text-title">
            {project.client}
          </span>
          <span className="block truncate text-label text-muted-foreground">
            {project.name}
          </span>
          <TimingBadge projectId={project.id} color={PAINTS[project.paint].accent} />
        </span>
        <RowStanding project={project} />
      </Link>
    </li>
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

  const overdue = standing.overdueCents > 0;

  return (
    <span className="shrink-0 text-right tabular-nums">
      {formatMoneyWhole(standing.amountCents)}
      {/* An overdue amount says more than "awaiting", so it takes that line. */}
      {!(overdue && standing.kind === 'awaiting') && (
        <span className="block text-label text-muted-foreground">
          {standing.kind === 'ready' ? 'to invoice' : 'awaiting'}
        </span>
      )}
      {overdue && (
        <span className="flex items-center justify-end gap-1.5 text-label text-destructive">
          <i className="size-2 bg-destructive" aria-hidden="true" />
          {formatMoneyWhole(standing.overdueCents)} overdue
        </span>
      )}
    </span>
  );
}
