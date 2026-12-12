import type { CSSProperties, ReactNode } from 'react';
import { cn } from '@/lib/utils';

type Art = 'time' | 'furniture' | 'invoices' | 'earnings';

const at = (ms: number): CSSProperties => ({ animationDelay: `${ms}ms` });

/**
 * A small drawing, one line, and an optional action, for a list with nothing
 * in it yet. The drawings are built from app tokens and assemble piece by
 * piece, like the guide's; inside a paint scope they wear the client's paint.
 */
export function EmptyState({
  art,
  children,
  action,
  className,
}: {
  art: Art;
  children: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('flex items-center gap-4 py-4', className)}>
      <div aria-hidden="true" className="h-14 w-16 shrink-0">
        {DRAWINGS[art]}
      </div>
      <div className="min-w-0">
        <p className="text-muted-foreground">{children}</p>
        {action && <div className="pt-0.5">{action}</div>}
      </div>
    </div>
  );
}

const DRAWINGS: Record<Art, ReactNode> = {
  // Entries stacking up, like logged time.
  time: (
    <div className="flex h-full flex-col justify-center gap-1.5">
      {[100, 72, 86].map((width, index) => (
        <span key={index} className="flex items-center gap-1.5">
          <i className="h-2 w-1 shrink-0 bg-paint-accent motion-safe:animate-pop" style={at(80 + index * 110)} />
          <i
            className="h-2 origin-left bg-border motion-safe:animate-fill-x"
            style={{ width: `${width}%`, ...at(140 + index * 110) }}
          />
        </span>
      ))}
    </div>
  ),
  // A chair, out of squares.
  furniture: (
    <div className="relative h-full">
      <i className="absolute top-1 left-4 h-7 w-2.5 bg-paint-accent motion-safe:animate-paint-down" style={at(80)} />
      <i className="absolute top-7 left-4 h-2.5 w-9 origin-left bg-paint-accent motion-safe:animate-fill-x" style={at(240)} />
      <i className="absolute top-9.5 left-4 h-4 w-1 bg-foreground/40 motion-safe:animate-paint-down" style={at(380)} />
      <i className="absolute top-9.5 left-12 h-4 w-1 bg-foreground/40 motion-safe:animate-paint-down" style={at(440)} />
    </div>
  ),
  // A sheet with a painted band and a few lines.
  invoices: (
    <div className="mx-auto flex h-full w-11 flex-col gap-1 border border-border bg-background p-1.5 motion-safe:animate-rise" style={at(60)}>
      <i className="h-1 origin-left bg-paint-accent motion-safe:animate-fill-x" style={at(200)} />
      {[80, 60, 70].map((width, index) => (
        <i
          key={index}
          className="h-0.5 origin-left bg-foreground/20 motion-safe:animate-fill-x"
          style={{ width: `${width}%`, ...at(300 + index * 90) }}
        />
      ))}
      <i className="mt-auto ml-auto h-1 w-3 bg-foreground/50 motion-safe:animate-pop" style={at(600)} />
    </div>
  ),
  // Months rising.
  earnings: (
    <div className="flex h-full items-end justify-center gap-1.5 border-b border-foreground">
      {[35, 55, 45, 80].map((height, index) => (
        <i
          key={index}
          className={cn(
            'w-2 origin-bottom motion-safe:animate-bar-grow',
            index === 3 ? 'bg-paint-accent' : 'bg-border'
          )}
          style={{ height: `${height}%`, ...at(100 + index * 90) }}
        />
      ))}
    </div>
  ),
};
