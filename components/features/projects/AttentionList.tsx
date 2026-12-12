import { useId } from 'react';
import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import type { AttentionLine } from '@/lib/domain/attention';
import { PAINTS } from '@/lib/domain/paints';
import { cn } from '@/lib/utils';

/** Shown before the rest are folded away, so the project list stays in view. */
const VISIBLE_LINES = 2;

/** A compact to-do above the project list. Each line opens its project. */
export function AttentionList({ lines }: { lines: AttentionLine[] }) {
  // Phones and the desktop sidebar can both be mounted, so the id must be unique.
  const headingId = useId();
  if (lines.length === 0) return null;
  const visible = lines.slice(0, VISIBLE_LINES);
  const folded = lines.slice(VISIBLE_LINES);

  return (
    <section aria-labelledby={headingId} className="mb-2 border-b border-border pb-2 md:px-3">
      <h2 id={headingId} className="pb-0.5 text-label font-medium text-foreground">
        Needs attention
      </h2>
      <ul>{visible.map((line, index) => <Line key={index} line={line} />)}</ul>
      {folded.length > 0 && (
        <details className="group/more">
          <summary className="flex min-h-9 cursor-pointer list-none items-center gap-1.5 text-label text-muted-foreground max-md:min-h-11 [&::-webkit-details-marker]:hidden">
            <ChevronRight
              className="size-3.5 transition-transform group-open/more:rotate-90"
              aria-hidden="true"
            />
            {folded.length} more
          </summary>
          <ul>{folded.map((line, index) => <Line key={index} line={line} />)}</ul>
        </details>
      )}
    </section>
  );
}

function Line({ line }: { line: AttentionLine }) {
  return (
    <li>
      <Link
        href={`/projects/${line.projectId}`}
        className="flex min-h-9 items-center gap-2.5 text-label max-md:min-h-11"
      >
        <i
          aria-hidden="true"
          className="h-3.5 w-1.5 shrink-0"
          style={{ background: PAINTS[line.paint].color }}
        />
        <span className="min-w-0 flex-1 truncate">{line.client}</span>
        <span
          className={cn(
            'shrink-0 tabular-nums',
            line.overdue ? 'text-destructive' : 'text-muted-foreground'
          )}
        >
          {line.text}
        </span>
      </Link>
    </li>
  );
}
