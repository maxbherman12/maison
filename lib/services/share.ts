import 'server-only';
import { cache } from 'react';
import { and, asc, eq, sql } from 'drizzle-orm';
import { db } from '@/lib/db/client';
import { furnitureItems, projects } from '@/lib/db/schema';
import { isUuid } from '@/lib/domain/ids';
import { SHARE_TOKEN_PATTERN, type SharedProject } from '@/lib/domain/share';
import { createBlobStore } from '@/lib/storage';
import type { BlobContent } from '@/lib/storage/blob-store';

/**
 * The one read that needs no session: a client page, found by its token.
 * The token is the whole credential, so every query here is keyed on it and
 * selects an explicit list of columns that are safe for the client to see.
 * Add a column only if the client should read it.
 */

const blobs = createBlobStore();

/** Cached per request: the page, its metadata, and its viewport all ask. */
export const getSharedProject = cache(async function getSharedProject(
  token: string
): Promise<SharedProject | null> {
  if (!SHARE_TOKEN_PATTERN.test(token)) return null;

  const [project] = await db
    .select({
      id: projects.id,
      client: projects.client,
      name: projects.name,
      paint: projects.paint,
    })
    .from(projects)
    .where(eq(projects.shareToken, token))
    .limit(1);
  if (!project) return null;

  const pieces = await db
    .select({
      id: furnitureItems.id,
      name: furnitureItems.name,
      vendor: furnitureItems.vendor,
      room: furnitureItems.room,
      status: furnitureItems.status,
      expectedOn: furnitureItems.expectedOn,
      photoVersion: sql<string | null>`left(md5(${furnitureItems.photoPathname}), 8)`,
    })
    .from(furnitureItems)
    .where(eq(furnitureItems.projectId, project.id))
    .orderBy(asc(furnitureItems.createdAt));

  return { client: project.client, name: project.name, paint: project.paint, pieces };
});

/** A piece's photo, only if the piece is on the project this token shares. */
export async function getSharedPhoto(token: string, itemId: string): Promise<BlobContent | null> {
  if (!SHARE_TOKEN_PATTERN.test(token) || !isUuid(itemId)) return null;

  const [item] = await db
    .select({ photoPathname: furnitureItems.photoPathname })
    .from(furnitureItems)
    .innerJoin(projects, eq(projects.id, furnitureItems.projectId))
    .where(and(eq(furnitureItems.id, itemId), eq(projects.shareToken, token)))
    .limit(1);

  return item?.photoPathname ? blobs.get(item.photoPathname) : null;
}
