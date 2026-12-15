'use client';

import {
  createContext,
  useContext,
  useOptimistic,
  useState,
  useTransition,
  type ReactNode,
} from 'react';
import { dismissNotification } from '@/lib/actions/notifications';
import type { Notification } from '@/lib/domain/notifications';

interface NotificationsContextValue {
  notifications: Notification[];
  dismiss: (key: string) => void;
  error: string | null;
}

const NotificationsContext = createContext<NotificationsContextValue | null>(null);

/**
 * The account's alerts, loaded by the app layout. Every action revalidates
 * the layout, so marking paid or invoicing refreshes them; a dismissal hides
 * the alert at once and the server confirms it.
 */
export function NotificationsProvider({
  notifications,
  children,
}: {
  notifications: Notification[];
  children: ReactNode;
}) {
  const [visible, hide] = useOptimistic(notifications, (current, key: string) =>
    current.filter((notification) => notification.key !== key)
  );
  const [, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function dismiss(key: string) {
    setError(null);
    startTransition(async () => {
      hide(key);
      const result = await dismissNotification(key);
      if (!result.ok) setError(result.error);
    });
  }

  return (
    <NotificationsContext value={{ notifications: visible, dismiss, error }}>
      {children}
    </NotificationsContext>
  );
}

export function useNotifications(): NotificationsContextValue {
  const value = useContext(NotificationsContext);
  if (!value) throw new Error('useNotifications requires a NotificationsProvider');
  return value;
}
