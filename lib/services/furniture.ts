import 'server-only';
import { randomUUID } from 'node:crypto';
import { and, eq, inArray, isNull } from 'drizzle-orm';
import { db } from '@/lib/db/client';
import { furnitureItems, projects } from '@/lib/db/schema';
import type { FurnitureStatus } from '@/lib/domain/furniture';
import { isUuid } from '@/lib/domain/ids';
import { MAX_PHOTO_BYTES } from '@/lib/domain/photos';
import { AppError } from '@/lib/errors';
import type { BlobContent, BlobStore } from '@/lib/storage/blob-store';
import type { FurnitureDeliveryInput, FurnitureInput } from '@/lib/validators/furniture';
import {
  ITEM_LOCKED_MESSAGE,
  activeProjectIds,
  requireOwnedProject,
} from './scope';

const GONE_MESSAGE = 'This item no longer exists or its project is archived.';

/** JPEG files start with these bytes; the browser always sends a JPEG. */
function isJpeg(data: Uint8Array): boolean {
  return data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff;
}

export class FurnitureService {
  constructor(
    private readonly ownerId: string,
    private readonly blobs: BlobStore
  ) {}

  async add(projectId: string, input: FurnitureInput): Promise<{ id: string }> {
    await requireOwnedProject(this.ownerId, projectId);
    const [item] = await db
      .insert(furnitureItems)
      .values({ ...input, projectId })
      .returning({ id: furnitureItems.id });
    return item;
  }

  async update(id: string, input: FurnitureInput): Promise<void> {
    const updated = await db
      .update(furnitureItems)
      .set(input)
      .where(and(this.isOwned(id), isNull(furnitureItems.invoiceId)))
      .returning({ id: furnitureItems.id });

    if (updated.length === 0) throw new AppError(ITEM_LOCKED_MESSAGE, 409);
  }

  /** Delivery continues after billing, so status can change on invoiced items. */
  async move(id: string, status: FurnitureStatus): Promise<void> {
    await this.updateDelivery(id, { status });
  }

  /** Status, room, and expected date: never billed, so open after invoicing too. */
  async updateDelivery(id: string, input: Partial<FurnitureDeliveryInput>): Promise<void> {
    const updated = await db
      .update(furnitureItems)
      .set(input)
      .where(this.isOwned(id))
      .returning({ id: furnitureItems.id });

    if (updated.length === 0) throw new AppError(GONE_MESSAGE, 409);
  }

  async delete(id: string): Promise<void> {
    const deleted = await db
      .delete(furnitureItems)
      .where(and(this.isOwned(id), isNull(furnitureItems.invoiceId)))
      .returning({ photoPathname: furnitureItems.photoPathname });

    if (deleted.length === 0) throw new AppError(ITEM_LOCKED_MESSAGE, 409);
    await this.discard(deleted[0].photoPathname);
  }

  /**
   * Stores a new photo of a piece and drops the old one. A photo does not
   * affect billing, so invoiced pieces may get one; archived projects may not.
   */
  async setPhoto(id: string, data: Uint8Array): Promise<void> {
    if (data.byteLength === 0 || !isJpeg(data)) {
      throw new AppError('That photo could not be read. Try another.', 400);
    }
    if (data.byteLength > MAX_PHOTO_BYTES) {
      throw new AppError('That photo is too large.', 413);
    }

    const [item] = await db
      .select({ photoPathname: furnitureItems.photoPathname })
      .from(furnitureItems)
      .where(this.isOwned(id))
      .limit(1);
    if (!item) throw new AppError(GONE_MESSAGE, 409);

    const pathname = `furniture/${this.ownerId}/${id}/${randomUUID()}.jpg`;
    await this.blobs.put(pathname, data, { contentType: 'image/jpeg' });

    const updated = await db
      .update(furnitureItems)
      .set({ photoPathname: pathname })
      .where(this.isOwned(id))
      .returning({ id: furnitureItems.id });
    if (updated.length === 0) {
      // Deleted or archived while uploading: the new photo has nowhere to go.
      await this.discard(pathname);
      throw new AppError(GONE_MESSAGE, 409);
    }
    await this.discard(item.photoPathname);
  }

  async removePhoto(id: string): Promise<void> {
    const [item] = await db
      .select({ photoPathname: furnitureItems.photoPathname })
      .from(furnitureItems)
      .where(this.isOwned(id))
      .limit(1);
    if (!item) throw new AppError(GONE_MESSAGE, 409);

    await db
      .update(furnitureItems)
      .set({ photoPathname: null })
      .where(this.isOwned(id));
    await this.discard(item.photoPathname);
  }

  /** A piece's photo, on any project this account owns, archived included. */
  async getPhoto(id: string): Promise<BlobContent | null> {
    if (!isUuid(id)) return null;
    const [item] = await db
      .select({ photoPathname: furnitureItems.photoPathname })
      .from(furnitureItems)
      .innerJoin(projects, eq(projects.id, furnitureItems.projectId))
      .where(and(eq(furnitureItems.id, id), eq(projects.ownerId, this.ownerId)))
      .limit(1);
    return item?.photoPathname ? this.blobs.get(item.photoPathname) : null;
  }

  /** Deletes a blob that nothing points at any more. A failure only leaves an orphan. */
  private async discard(pathname: string | null): Promise<void> {
    if (!pathname) return;
    try {
      await this.blobs.delete(pathname);
    } catch (error) {
      console.error('[furniture] failed to delete photo blob', error);
    }
  }

  /** An item on one of this account's active projects: the scope for every write. */
  private isOwned(id: string) {
    return and(
      eq(furnitureItems.id, id),
      inArray(furnitureItems.projectId, activeProjectIds(this.ownerId))
    );
  }
}
