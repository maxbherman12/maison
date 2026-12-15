import 'server-only';
import { listAdmittedAccounts, type AdmittedAccount } from '@/lib/auth/accounts';
import { requireUser } from '@/lib/auth/session';
import { createBlobStore } from '@/lib/storage';
import { ChargeService } from './charges';
import { FurnitureService } from './furniture';
import { InvoiceService } from './invoices';
import { NotificationService } from './notifications';
import { ProjectService } from './projects';
import { SettingsService } from './settings';

const blobStore = createBlobStore();

/** Private on purpose: only the authenticated entry point may supply an owner id. */
function createServices(ownerId: string, ownerName: string) {
  const settings = new SettingsService(ownerId);
  return {
    projects: new ProjectService(ownerId),
    charges: new ChargeService(ownerId),
    furniture: new FurnitureService(ownerId, blobStore),
    invoices: new InvoiceService(ownerId, blobStore, settings, ownerName),
    notifications: new NotificationService(ownerId, settings),
    settings,
  };
}

export type Services = ReturnType<typeof createServices>;

/**
 * The signed-in account's services. The only way to reach business logic, so
 * every read and write is scoped to the session. Redirects to sign-in without
 * a valid session.
 */
export async function getServices(): Promise<Services> {
  const user = await requireUser();
  return createServices(user.id, user.name);
}

/**
 * Runs `work` once per admitted account, for scheduled jobs that have no
 * session. Never call it from a request handler: it is the only path that
 * builds services without the signed-in user. One account failing is logged
 * and does not stop the rest. Returns how many accounts failed.
 */
export async function forEachAccount(
  work: (services: Services, account: AdmittedAccount) => Promise<void>
): Promise<{ failed: number }> {
  let failed = 0;
  for (const account of await listAdmittedAccounts()) {
    try {
      await work(createServices(account.id, account.name), account);
    } catch (error) {
      failed += 1;
      console.error(`Scheduled work failed for account ${account.id}`, error);
    }
  }
  return { failed };
}
