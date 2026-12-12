import type {
  accountSettings,
  charges,
  furnitureItems,
  invoiceLineItems,
  invoices,
  projects,
} from '../db/schema';
import type { ProjectChores } from './attention';
import type { ProjectBalance } from './standing';

export type Project = typeof projects.$inferSelect;
export type Charge = typeof charges.$inferSelect;
/** A furniture row as stored. Server-only: it carries the photo's blob key. */
export type FurnitureRecord = Omit<typeof furnitureItems.$inferSelect, 'photoPathname'>;

/**
 * A piece as the UI sees it: never the photo's blob key. `photoVersion`
 * changes with each new photo (null without one) and only busts caches.
 */
export interface FurnitureItem extends FurnitureRecord {
  photoVersion: string | null;
}
export type InvoiceLineItem = typeof invoiceLineItems.$inferSelect;

/** An account's settings as the UI sees them: never the owner or timestamps. */
export type AccountSettings = Omit<
  typeof accountSettings.$inferSelect,
  'ownerId' | 'updatedAt' | 'guideSeenAt'
>;

/** An invoice as the UI sees it: never the storage key or owner. */
export type Invoice = Omit<typeof invoices.$inferSelect, 'pathname' | 'ownerId'>;

/** A project as the command palette lists it. */
export type ProjectSummary = Pick<Project, 'id' | 'client' | 'name' | 'paint' | 'archivedAt'>;

export interface ProjectListItem extends Project, ProjectBalance, ProjectChores {}

export interface ProjectDetail extends Project {
  charges: Charge[];
  furniture: FurnitureItem[];
  /** Distinct titles of this project's time entries, newest first. */
  recentTaskTitles: string[];
}

export interface InvoiceListItem extends Invoice {
  lineItemCount: number;
}

export interface InvoiceDetail extends Invoice {
  lineItems: InvoiceLineItem[];
}
