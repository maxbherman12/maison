'use client';

import { useState, useSyncExternalStore, type ReactNode } from 'react';
import { shareProject, stopSharingProject } from '@/lib/actions/projects';
import { useAction } from '@/lib/actions/use-action';
import { clientPagePath } from '@/lib/domain/share';
import type { Project } from '@/lib/domain/types';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Toast, useNotice } from '@/components/ui/toast';

const noSubscribe = () => () => {};

/** This site's origin, once in the browser; '' while rendering on the server. */
function useOrigin(): string {
  return useSyncExternalStore(noSubscribe, () => window.location.origin, () => '');
}

/**
 * The client's read-only page: furniture, photos, and delivery, never money.
 * Off until turned on; replacing the link or turning it off stops the old one.
 */
export function ShareControl({ project }: { project: Project }) {
  const { run, pending, error } = useAction();
  const [confirming, setConfirming] = useState<'replace' | 'off' | null>(null);
  const [notice, setNotice] = useNotice(3000);
  const origin = useOrigin();
  const url = project.shareToken ? `${origin}${clientPagePath(project.shareToken)}` : null;

  async function copy() {
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      setNotice({ tone: 'success', text: 'Link copied' });
    } catch {
      setNotice({ tone: 'error', text: 'Couldn’t copy. Select the link and copy it.' });
    }
  }

  return (
    <div className="border-t border-border pt-2.5">
      <p className="text-label font-medium text-foreground">Client page</p>
      <p className="text-label text-muted-foreground">
        A read-only page of this project’s furniture, photos, and deliveries, for{' '}
        {project.client || 'your client'}. It never shows prices.
      </p>

      {url ? (
        <>
          <input
            readOnly
            value={url}
            aria-label="Client page link"
            onFocus={(event) => event.target.select()}
            className="mt-2 h-10 w-full border-b border-border bg-transparent text-label outline-none focus:border-foreground"
          />
          <div className="flex flex-wrap gap-x-4">
            <LinkButton onClick={copy}>Copy link</LinkButton>
            <a
              href={url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-11 items-center text-label underline underline-offset-3"
            >
              Open
            </a>
            <LinkButton onClick={() => setConfirming('replace')}>Replace link</LinkButton>
            <LinkButton onClick={() => setConfirming('off')}>Turn off</LinkButton>
          </div>
        </>
      ) : (
        <LinkButton disabled={pending} onClick={() => run(() => shareProject(project.id))}>
          {pending ? 'Turning on…' : 'Turn on client page'}
        </LinkButton>
      )}
      {error && !confirming && <p className="text-label text-destructive">{error}</p>}

      {confirming && (
        <ConfirmDialog
          title={confirming === 'replace' ? 'Replace the link?' : 'Turn off the client page?'}
          description={
            confirming === 'replace'
              ? 'The current link stops working right away. Send the new one to anyone who should still see the page.'
              : 'The link stops working right away. Turning it back on makes a new link.'
          }
          confirmLabel={confirming === 'replace' ? 'Replace link' : 'Turn off'}
          pending={pending}
          error={error}
          onClose={() => setConfirming(null)}
          onConfirm={() =>
            confirming === 'replace'
              ? run(() => shareProject(project.id), () => setConfirming(null))
              : run(() => stopSharingProject(project.id), () => setConfirming(null))
          }
        />
      )}
      <Toast notice={notice} />
    </div>
  );
}

function LinkButton({
  onClick,
  disabled,
  children,
}: {
  onClick: () => void;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="inline-flex min-h-11 items-center text-label underline underline-offset-3 disabled:opacity-50"
    >
      {children}
    </button>
  );
}
