'use client';

import { useEffect, useState } from 'react';
import { Check, X } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface Notice {
  tone: 'success' | 'error';
  text: string;
  /** One follow-up, such as Undo. */
  action?: { label: string; onClick: () => void };
}

/** Show a transient notice and clear it after `timeout` ms. */
export function useNotice(timeout = 2800) {
  const [notice, setNotice] = useState<Notice | null>(null);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), timeout);
    return () => window.clearTimeout(timer);
  }, [notice, timeout]);

  return [notice, setNotice] as const;
}

export function Toast({
  notice,
  onDismiss,
}: {
  notice: Notice | null;
  /** Clears the notice once its action is used. */
  onDismiss?: () => void;
}) {
  if (!notice) return null;
  const { action } = notice;

  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        'pointer-events-none fixed bottom-[calc(1.25rem+env(safe-area-inset-bottom))] left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 px-4 py-2.5 text-sm text-background',
        notice.tone === 'error' ? 'bg-destructive text-white' : 'bg-foreground'
      )}
    >
      {notice.tone === 'success' ? (
        <Check className="size-4" />
      ) : (
        <X className="size-4" />
      )}
      {notice.text}
      {action && (
        <button
          type="button"
          onClick={() => {
            action.onClick();
            onDismiss?.();
          }}
          className="pointer-events-auto -my-1.5 ml-2 min-h-9 font-medium underline underline-offset-3"
        >
          {action.label}
        </button>
      )}
    </div>
  );
}
