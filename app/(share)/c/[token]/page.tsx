import type { Metadata, Viewport } from 'next';
import { notFound } from 'next/navigation';
import { formatShortDate } from '@/lib/domain/dates';
import { FURNITURE_STATUSES, groupByRoom } from '@/lib/domain/furniture';
import { PAINTS, paintStyle } from '@/lib/domain/paints';
import {
  CLIENT_STATUS_LABELS,
  sharedPhotoUrl,
  type SharedPiece,
} from '@/lib/domain/share';
import { getSharedProject } from '@/lib/services/share';

type Props = { params: Promise<{ token: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const project = await getSharedProject((await params).token);
  return {
    title: project ? `${project.client} · Selections` : 'Maison',
    robots: { index: false, follow: false },
    referrer: 'no-referrer',
  };
}

export async function generateViewport({ params }: Props): Promise<Viewport> {
  const project = await getSharedProject((await params).token);
  return { themeColor: project ? PAINTS[project.paint].color : '#ffffff' };
}

/**
 * The client's read-only page: the project's wall and its furniture, by room,
 * with where each piece is. No prices or anything else about the money. The
 * link is the only credential, and turning sharing off 404s it at once.
 */
export default async function ClientPage({ params }: Props) {
  const { token } = await params;
  const project = await getSharedProject(token);
  if (!project) notFound();

  const delivered = project.pieces.filter((piece) => piece.status === 'Delivered').length;
  const total = project.pieces.length;

  return (
    <main style={paintStyle(project.paint)} className="min-h-0 flex-1 overflow-y-auto">
      <header className="bg-primary px-6 pt-[max(2rem,env(safe-area-inset-top))] pb-8 text-primary-foreground motion-safe:animate-paint-down md:px-12 md:pt-16 md:pb-12">
        <div className="mx-auto max-w-5xl">
          <p className="text-label opacity-85">Selections for</p>
          <h1 className="font-serif text-heading font-normal break-words md:text-hero md:leading-none">
            {project.client}
          </h1>
          <p className="pt-1 text-label opacity-85">{project.name}</p>
          {total > 0 && (
            <div className="flex items-center gap-3 pt-6 md:max-w-md">
              <span className="relative h-[3px] flex-1 bg-primary-foreground/25" aria-hidden="true">
                <span
                  className="absolute inset-y-0 left-0 origin-left bg-primary-foreground motion-safe:animate-fill-x"
                  style={{ width: `${(delivered / total) * 100}%`, animationDelay: '300ms' }}
                />
              </span>
              <span className="text-label tabular-nums">
                {delivered} of {total} delivered
              </span>
            </div>
          )}
        </div>
      </header>

      <div className="mx-auto max-w-5xl px-6 py-6 md:px-12 md:py-10">
        {total === 0 ? (
          <p className="text-muted-foreground">Nothing has been selected yet. Check back soon.</p>
        ) : (
          groupByRoom(project.pieces).map((group, index) => (
            <section key={group.room ?? 'all'} className="pb-8">
              {group.room && (
                <h2 className="mb-3 flex items-baseline justify-between border-b border-border pb-1.5 text-label font-medium">
                  {group.room}
                  <span className="font-normal text-muted-foreground">{group.items.length}</span>
                </h2>
              )}
              <ul className="grid grid-cols-2 gap-x-4 gap-y-6 md:grid-cols-3 lg:grid-cols-4">
                {group.items.map((piece, at) => (
                  <PieceCard key={piece.id} token={token} piece={piece} order={index * 4 + at} />
                ))}
              </ul>
            </section>
          ))
        )}
        <p className="border-t border-border pt-4 text-label text-muted-foreground">
          Shared by your designer. This page updates as pieces are ordered and arrive.
        </p>
      </div>
    </main>
  );
}

function PieceCard({ token, piece, order }: { token: string; piece: SharedPiece; order: number }) {
  const reached = FURNITURE_STATUSES.indexOf(piece.status);
  return (
    <li
      className="min-w-0 motion-safe:animate-rise"
      style={{ animationDelay: `${Math.min(order, 12) * 50}ms` }}
    >
      <div className="aspect-square overflow-hidden bg-muted">
        {piece.photoVersion ? (
          <img
            src={sharedPhotoUrl(token, piece.id, piece.photoVersion)}
            alt={piece.name}
            loading="lazy"
            referrerPolicy="no-referrer"
            className="size-full object-cover"
          />
        ) : (
          <span
            aria-hidden="true"
            className="grid size-full place-items-center font-serif text-amount text-paint-accent/40"
          >
            {piece.name.trim().charAt(0).toUpperCase()}
          </span>
        )}
      </div>
      <p className="line-clamp-2 pt-2 font-medium break-words">{piece.name}</p>
      {piece.vendor && <p className="truncate text-label text-muted-foreground">{piece.vendor}</p>}
      <p className="flex items-center gap-2 pt-1 text-label">
        {CLIENT_STATUS_LABELS[piece.status]}
        <span className="flex gap-[3px]" aria-hidden="true">
          {FURNITURE_STATUSES.map((stage, index) => (
            <i
              key={stage}
              className={index <= reached ? 'h-[3px] w-2.5 bg-paint-accent' : 'h-[3px] w-2.5 bg-border'}
            />
          ))}
        </span>
      </p>
      {piece.status !== 'Delivered' && piece.expectedOn && (
        <p className="text-label text-muted-foreground">
          Expected {formatShortDate(piece.expectedOn)}
        </p>
      )}
    </li>
  );
}
