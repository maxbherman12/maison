import type { ProjectSummary } from '@/lib/domain/types';

export interface Command {
  id: string;
  group: 'This project' | 'Projects' | 'Pages';
  label: string;
  hint?: string;
  href: string;
  /** A project's paint, drawn as a stripe. */
  paint?: ProjectSummary['paint'];
  /** The single key that runs it outside the palette. */
  shortcut?: string;
}

/** Single-key shortcuts. Project ones need an open, active project. */
export const SHORTCUTS: { key: string; label: string; path: (projectId: string) => string; project: boolean }[] = [
  { key: 'n', label: 'New project', path: () => '/projects/new', project: false },
  { key: 'a', label: 'Add', path: (id) => `/projects/${id}/log`, project: true },
  { key: 't', label: 'Log time', path: (id) => `/projects/${id}/log?type=hours`, project: true },
  { key: 'f', label: 'Add a piece', path: (id) => `/projects/${id}/log?type=furniture`, project: true },
  { key: 'i', label: 'Invoice', path: (id) => `/projects/${id}/invoices/new`, project: true },
  { key: 'e', label: 'Edit project', path: (id) => `/projects/${id}/edit`, project: true },
];

const PAGES: Command[] = [
  { id: 'page-projects', group: 'Pages', label: 'Projects', href: '/projects' },
  { id: 'page-earnings', group: 'Pages', label: 'Earnings', href: '/earnings' },
  { id: 'page-settings', group: 'Pages', label: 'Settings', href: '/settings' },
  { id: 'page-new', group: 'Pages', label: 'New project', href: '/projects/new', shortcut: 'n' },
];

/** Everything the palette can do from here, in the order it lists them. */
export function buildCommands(
  projects: readonly ProjectSummary[],
  current: ProjectSummary | undefined
): Command[] {
  const projectActions: Command[] =
    current && !current.archivedAt
      ? SHORTCUTS.filter((shortcut) => shortcut.project).map((shortcut) => ({
          id: `action-${shortcut.key}`,
          group: 'This project',
          label: shortcut.label,
          hint: current.client,
          href: shortcut.path(current.id),
          shortcut: shortcut.key,
        }))
      : [];

  // Active projects first, archived after.
  const ordered = [
    ...projects.filter((project) => !project.archivedAt),
    ...projects.filter((project) => project.archivedAt),
  ];
  const projectCommands: Command[] = ordered.map((project) => ({
    id: `project-${project.id}`,
    group: 'Projects',
    label: project.client,
    hint: project.archivedAt ? `${project.name} · Archived` : project.name,
    href: `/projects/${project.id}`,
    paint: project.paint,
  }));

  return [...projectActions, ...projectCommands, ...PAGES];
}

/** Case-insensitive substring match on the label and hint. */
export function filterCommands(commands: readonly Command[], query: string): Command[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return [...commands];
  return commands.filter((command) =>
    `${command.label} ${command.hint ?? ''}`.toLowerCase().includes(needle)
  );
}
