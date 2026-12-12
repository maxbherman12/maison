import { formatDate } from './dates';
import { formatMoneyWhole } from './money';
import type { Paint } from './paints';
import type { ProjectBalance } from './standing';

/** The counts behind "Needs attention", aggregated per project by `projects.list()`. */
export interface ProjectChores {
  /** Invoices created but not marked sent. */
  unsentCount: number;
  /** Furniture still to order. */
  toOrderCount: number;
  /** Furniture past its expected date and not delivered. */
  lateCount: number;
  /** The oldest date on time or a charge not yet invoiced, as `YYYY-MM-DD`. */
  oldestPendingOn: string | null;
}

export interface AttentionLine {
  projectId: string;
  client: string;
  paint: Paint;
  text: string;
  /** Money overdue or a delivery late: shown in red. */
  overdue: boolean;
}

/** Work older than this without an invoice gets a nudge. */
export const STALE_WORK_DAYS = 30;

const DAY_MS = 24 * 60 * 60 * 1000;
const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;

/**
 * What needs doing across active projects, most urgent first: money overdue,
 * invoices not sent, deliveries running late, work left unbilled for a
 * month, pieces to order.
 * Archived projects are read-only, so they are left out.
 */
export function needsAttention(
  projects: readonly (ProjectBalance &
    ProjectChores & {
      id: string;
      client: string;
      paint: Paint;
      archivedAt: Date | null;
    })[],
  now: Date = new Date()
): AttentionLine[] {
  const active = projects.filter((project) => !project.archivedAt);
  const line = (project: (typeof active)[number], text: string, overdue = false) => ({
    projectId: project.id,
    client: project.client,
    paint: project.paint,
    text,
    overdue,
  });
  const staleBefore = now.getTime() - STALE_WORK_DAYS * DAY_MS;

  return [
    ...active
      .filter((project) => project.overdueCents > 0)
      .map((project) => line(project, `${formatMoneyWhole(project.overdueCents)} overdue`, true)),
    ...active
      .filter((project) => project.unsentCount > 0)
      .map((project) => line(project, `${plural(project.unsentCount, 'invoice')} not sent`)),
    ...active
      .filter((project) => project.lateCount > 0)
      .map((project) => line(project, `${plural(project.lateCount, 'piece')} late`, true)),
    ...active
      .filter(
        (project) =>
          project.oldestPendingOn !== null &&
          new Date(project.oldestPendingOn).getTime() < staleBefore
      )
      .map((project) =>
        line(project, `Unbilled since ${formatDate(project.oldestPendingOn)}`)
      ),
    ...active
      .filter((project) => project.toOrderCount > 0)
      .map((project) => line(project, `${plural(project.toOrderCount, 'piece')} to order`)),
  ];
}
