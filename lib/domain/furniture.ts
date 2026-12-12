import { formatShortDate } from './dates';

/** Fulfilment stages in board order. The one list of furniture statuses. */
export const FURNITURE_STATUSES = [
  'Pending',
  'Ordered',
  'In transit',
  'Delivered',
] as const;

export type FurnitureStatus = (typeof FURNITURE_STATUSES)[number];

export const FURNITURE_STATUS_LABELS: Record<FurnitureStatus, string> = {
  Pending: 'To order',
  Ordered: 'Ordered',
  'In transit': 'In transit',
  Delivered: 'Delivered',
};

/** What a row says about delivery: when it arrives, or that it is late. */
export function deliveryNote(
  item: { status: FurnitureStatus; expectedOn: string | null },
  /** Today where the person is, as `YYYY-MM-DD`. */
  today: string
): { text: string; late: boolean } | null {
  if (item.status === 'Delivered' || !item.expectedOn) return null;
  return item.expectedOn < today
    ? { text: `Late · was due ${formatShortDate(item.expectedOn)}`, late: true }
    : { text: `Arrives ${formatShortDate(item.expectedOn)}`, late: false };
}

/** The heading for pieces with no room, listed last. */
export const NO_ROOM_LABEL = 'Other';

/**
 * Pieces grouped by room, rooms in the order they first appear and pieces
 * with no room last. With no rooms at all there is one unnamed group, so the
 * list shows no headings.
 */
export function groupByRoom<T extends { room: string }>(
  items: readonly T[]
): { room: string | null; items: T[] }[] {
  if (!items.some((item) => item.room)) return [{ room: null, items: [...items] }];

  const groups = new Map<string, T[]>();
  for (const item of items) {
    const room = item.room || NO_ROOM_LABEL;
    groups.set(room, [...(groups.get(room) ?? []), item]);
  }
  const named = [...groups].filter(([room]) => room !== NO_ROOM_LABEL);
  const rest = groups.get(NO_ROOM_LABEL);
  return [
    ...named.map(([room, grouped]) => ({ room, items: grouped })),
    ...(rest ? [{ room: NO_ROOM_LABEL, items: rest }] : []),
  ];
}

/** The rooms already used on a project, for the Room field's suggestions. */
export function projectRooms(items: readonly { room: string }[]): string[] {
  return [...new Set(items.map((item) => item.room).filter(Boolean))];
}
