import type { ReactNode } from 'react';
import { ImpersonationBanner } from '@/components/features/auth/ImpersonationBanner';
import { CommandPaletteProvider } from '@/components/features/palette/CommandPalette';
import { GuideProvider } from '@/components/features/guide/GuideProvider';
import { TimerProvider } from '@/components/features/timer/TimerProvider';
import { requireSession } from '@/lib/auth/session';
import { SessionProvider } from '@/lib/auth/session-provider';
import { getServices } from '@/lib/services';

/**
 * Authenticated app frame. The proxy redirects cookie-less visitors, but this
 * is the check that actually verifies the session and the allowlist.
 *
 * The guide opens by itself until the account first closes it. An admin who is
 * impersonating never sees it open, so they cannot mark it seen for the user.
 */
export default async function AppLayout({ children }: { children: ReactNode }) {
  const { user, session } = await requireSession();
  const isImpersonating = Boolean(session.impersonatedBy);
  const { settings, timer, projects } = await getServices();
  const [seenGuide, runningTimer, projectSummaries] = await Promise.all([
    settings.hasSeenGuide(),
    timer.get(),
    projects.summaries(),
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
      <TimerProvider timer={runningTimer}>
        <GuideProvider initialOpen={showGuide}>
          <CommandPaletteProvider projects={projectSummaries}>
            <div className="flex min-h-0 flex-1 flex-col">
              {isImpersonating && <ImpersonationBanner name={user.name} />}
              {children}
            </div>
          </CommandPaletteProvider>
        </GuideProvider>
      </TimerProvider>
    </SessionProvider>
  );
}
