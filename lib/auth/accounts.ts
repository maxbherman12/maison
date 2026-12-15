import 'server-only';
import { asc } from 'drizzle-orm';
import { isAllowedEmail } from '@/lib/auth/allowlist';
import { requireAdmin } from '@/lib/auth/session';
import { user } from '@/lib/db/auth-schema';
import { db } from '@/lib/db/client';

export interface AccountSummary {
  id: string;
  name: string;
  email: string;
  role: string | null;
  banned: boolean | null;
}

/** Every account, for the admin page. */
export async function listAccounts(): Promise<AccountSummary[]> {
  await requireAdmin();

  return db
    .select({
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      banned: user.banned,
    })
    .from(user)
    .orderBy(asc(user.createdAt));
}

export interface AdmittedAccount {
  id: string;
  name: string;
  email: string;
}

/**
 * Accounts that may use the app right now: on the allowlist and not banned.
 * For scheduled jobs, which run without a session.
 */
export async function listAdmittedAccounts(): Promise<AdmittedAccount[]> {
  const rows = await db
    .select({ id: user.id, name: user.name, email: user.email, banned: user.banned })
    .from(user)
    .orderBy(asc(user.createdAt));

  return rows
    .filter((row) => !row.banned && isAllowedEmail(row.email))
    .map(({ id, name, email }) => ({ id, name, email }));
}
