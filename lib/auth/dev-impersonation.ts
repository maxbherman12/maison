import 'server-only';
import { eq } from 'drizzle-orm';
import { auth } from '@/lib/auth/server';
import { PREVIEW_USER_ID, devImpersonationUserId } from '@/lib/auth/dev-mode';
import { isPreviewDeployment } from '@/lib/deployment';
import { isUuid } from '@/lib/domain/ids';
import { user as userTable } from '@/lib/db/auth-schema';
import { db } from '@/lib/db/client';

type BetterAuthSession = NonNullable<
  Awaited<ReturnType<typeof auth.api.getSession>>
>;

/**
 * Builds the same `{ session, user }` shape Better Auth returns, without
 * creating a session row or requiring an OAuth cookie.
 *
 * This is an explicit development/preview override, so the allowlist and ban
 * checks are intentionally not applied here. Real sessions still go through them in
 * `getSession`.
 */
export async function getDevImpersonationSession(): Promise<BetterAuthSession | null> {
  const userId = devImpersonationUserId();
  if (!userId) return null;

  if (!isUuid(userId)) {
    throw new Error(
      `IMPERSONATE_USER must be a UUID. Received: ${userId}`
    );
  }

  const account = await findAccount(userId);

  if (!account) {
    throw new Error(
      `IMPERSONATE_USER points to an unknown user id: ${userId}`
    );
  }

  const now = new Date();
  const expiresAt = new Date(now.getTime() + 1000 * 60 * 60 * 24 * 14);

  return {
    session: {
      id: crypto.randomUUID(),
      token: `dev-${account.id}`,
      userId: account.id,
      expiresAt,
      createdAt: now,
      updatedAt: now,
      ipAddress: null,
      userAgent: null,
      impersonatedBy: null,
    },
    user: account,
  } as BetterAuthSession;
}

async function findAccount(userId: string) {
  const [account] = await db
    .select()
    .from(userTable)
    .where(eq(userTable.id, userId))
    .limit(1);
  if (account || !isPreviewDeployment() || userId !== PREVIEW_USER_ID) {
    return account;
  }

  // First visit to a fresh preview database: create the test account. This
  // only runs on Preview, which can only reach the preview database.
  await db
    .insert(userTable)
    .values({
      id: PREVIEW_USER_ID,
      name: 'Preview tester',
      email: 'preview@maison.test',
      emailVerified: true,
      role: 'admin',
    })
    .onConflictDoNothing();

  const [created] = await db
    .select()
    .from(userTable)
    .where(eq(userTable.id, userId))
    .limit(1);
  return created;
}
