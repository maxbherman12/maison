import type { ReactNode } from 'react';
import { ImpersonationBanner } from '@/components/features/auth/ImpersonationBanner';
import { GuideProvider } from '@/components/features/guide/GuideProvider';
import { NotificationsProvider } from '@/components/features/notifications/NotificationsProvider';
import { requireSession } from '@/lib/auth/session';
import { SessionProvider } from '@/lib/auth/session-provider';
import { getServices } from '@/lib/services';

/**
 * Authenticated app frame. The proxy redirects cookie-less visitors, but this
 * is the check that actually verifies the session and the allowlist.
 *
 * Alerts are derived here on every render of the frame, so any action (which
 * revalidates the layout) refreshes the bell.
 *
 * The guide opens by itself until the account first closes it. An admin who is
 * impersonating never sees it open, so they cannot mark it seen for the user.
 */
export default async function AppLayout({ children }: { children: ReactNode }) {
  const { user, session } = await requireSession();
  const isImpersonating = Boolean(session.impersonatedBy);
  const { settings, notifications } = await getServices();
  const [seenGuide, alerts] = await Promise.all([
    settings.hasSeenGuide(),
    notifications.list(),
  ]);
  const showGuide = !isImpersonating && !seenGuide;

  return (
    <SessionProvider
      session={{
        name: user.name,
        email: user.email,
        isAdmin: user.role === 'admin' && !isImpersonating,
        isImpersonating,
      }}
    >
      <GuideProvider initialOpen={showGuide}>
        <NotificationsProvider notifications={alerts}>
          <div className="flex min-h-0 flex-1 flex-col">
            {isImpersonating && <ImpersonationBanner name={user.name} />}
            {children}
          </div>
        </NotificationsProvider>
      </GuideProvider>
    </SessionProvider>
  );
}
