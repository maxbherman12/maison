import { isPreviewDeployment } from '@/lib/deployment';

/**
 * Auth bypass for development and Vercel Preview.
 *
 * Setting `IMPERSONATE_USER=<user id>` makes the server resolve every request
 * as that account. On Preview, where Google OAuth cannot work because every
 * deployment has its own host, the bypass is always on: it uses
 * `IMPERSONATE_USER` when set and the preview test account otherwise. Preview
 * only ever reaches the preview database (`lib/db/url.ts`).
 *
 * Production ignores the switch entirely, so a stray environment variable can
 * never bypass authentication.
 *
 * This module must stay free of database and Node-only imports: `proxy.ts`
 * imports it.
 */

/** The account every preview deployment signs in as by default. */
export const PREVIEW_USER_ID = '00000000-0000-4000-8000-000000000001';

let warnedAboutProduction = false;

export function devImpersonationUserId(): string | null {
  const userId = process.env.IMPERSONATE_USER?.trim() || null;

  if (isPreviewDeployment()) return userId ?? PREVIEW_USER_ID;
  if (!userId) return null;

  if (process.env.NODE_ENV === 'production') {
    if (!warnedAboutProduction) {
      warnedAboutProduction = true;
      console.warn(
        '[auth] IMPERSONATE_USER is a development-only setting and is ignored in production.'
      );
    }
    return null;
  }

  return userId;
}
