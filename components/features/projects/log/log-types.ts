/** What can be added to a project. Plain module, so server pages can parse the URL. */
export const LOG_TYPES = ['hours', 'furniture', 'charge'] as const;

export type LogType = (typeof LOG_TYPES)[number];

/** A `?type=` value from the URL, or null for anything else. */
export function parseLogType(value: string | undefined): LogType | null {
  return LOG_TYPES.find((type) => type === value) ?? null;
}
