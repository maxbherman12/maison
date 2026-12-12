'use client';

import {
  createContext,
  useContext,
  useEffect,
  useId,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Dialog } from '@base-ui/react/dialog';
import { Search } from 'lucide-react';
import { PAINTS } from '@/lib/domain/paints';
import type { ProjectSummary } from '@/lib/domain/types';
import { cn } from '@/lib/utils';
import { SHORTCUTS, buildCommands, filterCommands, type Command } from './commands';

const PaletteContext = createContext<() => void>(() => {});

/** Opens the command palette, e.g. from the header's search button. */
export function useOpenPalette() {
  return useContext(PaletteContext);
}

/** True when a key press belongs to a field or an open dialog, not to us. */
function isBusy(event: KeyboardEvent): boolean {
  const target = event.target as HTMLElement | null;
  if (target?.closest('input, textarea, select, [contenteditable="true"]')) return true;
  return document.querySelector('[role="dialog"], [role="alertdialog"]') !== null;
}

/**
 * ⌘K / Ctrl+K (or "/") opens a palette to jump to any project, page, or the
 * open project's actions. Single keys run the common ones directly; "?" opens
 * the palette, which lists them.
 */
export function CommandPaletteProvider({
  projects,
  children,
}: {
  projects: ProjectSummary[];
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const { id } = useParams<{ id?: string }>();
  const current = projects.find((project) => project.id === id);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setOpen((wasOpen) => !wasOpen);
        return;
      }
      if (event.metaKey || event.ctrlKey || event.altKey || isBusy(event)) return;

      if (event.key === '/' || event.key === '?') {
        event.preventDefault();
        setOpen(true);
        return;
      }
      const shortcut = SHORTCUTS.find((candidate) => candidate.key === event.key.toLowerCase());
      if (!shortcut || event.shiftKey) return;
      if (shortcut.project && (!current || current.archivedAt)) return;
      event.preventDefault();
      router.push(shortcut.path(current?.id ?? ''));
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [current, router]);

  return (
    <PaletteContext value={() => setOpen(true)}>
      {children}
      {open && (
        <Palette
          commands={buildCommands(projects, current)}
          onClose={() => setOpen(false)}
          onRun={(command) => {
            setOpen(false);
            router.push(command.href);
          }}
        />
      )}
    </PaletteContext>
  );
}

function Palette({
  commands,
  onClose,
  onRun,
}: {
  commands: Command[];
  onClose: () => void;
  onRun: (command: Command) => void;
}) {
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const listId = useId();
  const results = useMemo(() => filterCommands(commands, query), [commands, query]);
  const selected = results[Math.min(active, results.length - 1)];

  function onKeyDown(event: React.KeyboardEvent) {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const step = event.key === 'ArrowDown' ? 1 : -1;
      setActive((index) => (Math.min(index, results.length - 1) + step + results.length) % results.length);
    } else if (event.key === 'Enter' && selected) {
      event.preventDefault();
      onRun(selected);
    }
  }

  return (
    <Dialog.Root open onOpenChange={(next) => !next && onClose()}>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-foreground/36" />
        <Dialog.Viewport className="fixed inset-0 z-50 flex items-start justify-center p-3 pt-[12vh]">
          <Dialog.Popup
            aria-label="Go to"
            className="flex max-h-[70vh] w-full max-w-lg flex-col bg-card outline-none motion-safe:animate-rise"
          >
            <Dialog.Title className="sr-only">Go to</Dialog.Title>
            <div className="flex shrink-0 items-center gap-3 border-b border-border px-4">
              <Search className="size-4 text-muted-foreground" aria-hidden="true" />
              <input
                autoFocus
                role="combobox"
                aria-expanded="true"
                aria-controls={listId}
                aria-activedescendant={selected ? `${listId}-${selected.id}` : undefined}
                aria-autocomplete="list"
                aria-label="Search projects and actions"
                placeholder="Search projects and actions"
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setActive(0);
                }}
                onKeyDown={onKeyDown}
                className="h-14 min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted-foreground"
              />
              <kbd className="text-label text-muted-foreground max-md:hidden">Esc</kbd>
            </div>
            <ul id={listId} role="listbox" aria-label="Results" className="min-h-0 overflow-y-auto overscroll-contain py-1.5">
              {results.length === 0 && (
                <li className="px-4 py-3 text-label text-muted-foreground">Nothing matches “{query}”.</li>
              )}
              {results.map((command, index) => (
                <li key={command.id} role="presentation">
                  {(index === 0 || results[index - 1].group !== command.group) && (
                    <p role="presentation" className="px-4 pt-2.5 pb-1 text-label text-muted-foreground">
                      {command.group}
                    </p>
                  )}
                  <div
                    id={`${listId}-${command.id}`}
                    role="option"
                    aria-selected={command === selected}
                    onMouseMove={() => setActive(index)}
                    onClick={() => onRun(command)}
                    className={cn(
                      'flex min-h-11 cursor-pointer items-center gap-3 px-4',
                      command === selected && 'bg-muted'
                    )}
                  >
                    {command.paint && (
                      <i
                        aria-hidden="true"
                        className="h-5 w-1.5 shrink-0"
                        style={{ background: PAINTS[command.paint].color }}
                      />
                    )}
                    <span className="min-w-0 flex-1 truncate">
                      {command.label}
                      {command.hint && (
                        <span className="text-label text-muted-foreground"> · {command.hint}</span>
                      )}
                    </span>
                    {command.shortcut && (
                      <kbd className="grid size-6 shrink-0 place-items-center border border-border text-label uppercase text-muted-foreground max-md:hidden">
                        {command.shortcut}
                      </kbd>
                    )}
                  </div>
                </li>
              ))}
            </ul>
            <p className="shrink-0 border-t border-border px-4 py-2 text-label text-muted-foreground max-md:hidden">
              ↑↓ to move · Enter to open · Press a key shown on the right from anywhere
            </p>
          </Dialog.Popup>
        </Dialog.Viewport>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/** The header's way in, for anyone who doesn't know ⌘K. */
export function PaletteButton({ className }: { className?: string }) {
  const openPalette = useOpenPalette();
  return (
    <button
      type="button"
      onClick={openPalette}
      aria-label="Search projects and actions"
      aria-keyshortcuts="Meta+K Control+K"
      className={cn(
        'flex h-9 items-center gap-2.5 border border-border px-3 text-label text-muted-foreground transition-colors hover:border-foreground hover:text-foreground',
        className
      )}
    >
      <Search className="size-3.5" aria-hidden="true" />
      Search
      <kbd className="font-sans">⌘K</kbd>
    </button>
  );
}
