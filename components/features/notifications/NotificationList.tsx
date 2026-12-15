'use client';

import Link from 'next/link';
import { X } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Sheet } from '@/components/ui/sheet';
import { paintStyle } from '@/lib/domain/paints';
import { cn } from '@/lib/utils';
import { useNotifications } from './NotificationsProvider';

/** Every open alert, each linking to where it is dealt with. */
export function NotificationList({ onClose }: { onClose: () => void }) {
  const { notifications, dismiss, error } = useNotifications();

  return (
    <Sheet
      title="Alerts"
      description={
        notifications.length === 0
          ? 'Nothing needs you right now.'
          : 'Dismiss one to hide it until something changes.'
      }
      onClose={onClose}
    >
      {error && <Alert className="mb-3">{error}</Alert>}
      {notifications.length > 0 && (
        <ul className="divide-y divide-border border-y border-border">
          {notifications.map((notification) => (
            <li
              key={notification.key}
              style={paintStyle(notification.paint)}
              className="flex items-start gap-2"
            >
              <span
                aria-hidden="true"
                className={cn(
                  'mt-[1.1rem] size-2 shrink-0',
                  notification.kind === 'invoice-overdue'
                    ? 'bg-destructive'
                    : 'bg-paint-accent'
                )}
              />
              <Link
                href={notification.href}
                onClick={onClose}
                className="min-w-0 flex-1 py-3 outline-none focus-visible:underline"
              >
                <span className="line-clamp-2 text-base text-foreground">
                  {notification.title}
                </span>
                <span className="mt-0.5 block text-label text-muted-foreground">
                  {notification.detail}
                </span>
              </Link>
              <button
                type="button"
                aria-label={`Dismiss: ${notification.title}`}
                title="Dismiss"
                onClick={() => dismiss(notification.key)}
                className="flex size-11 shrink-0 items-center justify-center text-muted-foreground transition-colors hover:text-foreground"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </Sheet>
  );
}
