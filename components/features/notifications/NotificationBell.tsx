'use client';

import { useState } from 'react';
import { Bell } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { NotificationList } from './NotificationList';
import { useNotifications } from './NotificationsProvider';

/** The header bell: a count of what needs the designer, opening the list. */
export function NotificationBell({ className }: { className?: string }) {
  const [open, setOpen] = useState(false);
  const { notifications } = useNotifications();
  const count = notifications.length;
  const overdue = notifications.some((n) => n.kind === 'invoice-overdue');
  const label =
    count === 0 ? 'Alerts' : `Alerts, ${count} ${count === 1 ? 'needs' : 'need'} you`;

  return (
    <>
      <button
        type="button"
        aria-label={label}
        title="Alerts"
        onClick={() => setOpen(true)}
        className={cn(
          buttonVariants({ variant: 'ghost', size: 'icon-lg' }),
          'relative hover:bg-transparent',
          className
        )}
      >
        <Bell className="size-[22px]" strokeWidth={1.3} aria-hidden="true" />
        {count > 0 && (
          <span
            aria-hidden="true"
            className={cn(
              'absolute top-1.5 right-1.5 grid h-4 min-w-4 place-items-center px-1 text-[0.625rem] leading-none font-medium tabular-nums text-background',
              overdue ? 'bg-destructive' : 'bg-foreground'
            )}
          >
            {count > 9 ? '9+' : count}
          </span>
        )}
      </button>
      {open && <NotificationList onClose={() => setOpen(false)} />}
    </>
  );
}
