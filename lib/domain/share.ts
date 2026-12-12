import type { FurnitureStatus } from './furniture';
import type { Paint } from './paints';

/** What a share token looks like: 32 random bytes in base64url. */
export const SHARE_TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

/** The client page's path for a token. */
export function clientPagePath(token: string): string {
  return `/c/${token}`;
}

/**
 * Everything the client page may show, and nothing else: no prices, trade,
 * markup, hours, invoices, or anything about the designer's account.
 */
export interface SharedProject {
  client: string;
  name: string;
  paint: Paint;
  pieces: SharedPiece[];
}

export interface SharedPiece {
  id: string;
  name: string;
  vendor: string;
  room: string;
  status: FurnitureStatus;
  expectedOn: string | null;
  /** Changes with each photo; null without one. */
  photoVersion: string | null;
}

/** Where a shared piece's photo is served from. */
export function sharedPhotoUrl(token: string, itemId: string, version: string): string {
  return `${clientPagePath(token)}/photo/${itemId}?v=${version}`;
}

/** Status in the client's words: "To order" is the designer's to-do. */
export const CLIENT_STATUS_LABELS: Record<FurnitureStatus, string> = {
  Pending: 'Selected',
  Ordered: 'Ordered',
  'In transit': 'On its way',
  Delivered: 'Delivered',
};
