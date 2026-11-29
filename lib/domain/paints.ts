import type { CSSProperties } from 'react';

/**
 * The wall colors a client can own. `ink` is the text color that sits on it.
 * `accent` is the paint as a mark on white (tab underline, progress, status
 * pips, the hours figure); it must reach 4.5:1 there, so light paints darken.
 */
export const PAINTS = {
  verdigris: { label: 'Verdigris', color: '#1F5E54', ink: '#F2F7F1', accent: '#1F5E54' },
  aubergine: { label: 'Aubergine', color: '#4F2556', ink: '#F8EFF6', accent: '#4F2556' },
  ochre: { label: 'Ochre', color: '#D2952A', ink: '#241A06', accent: '#8F5E10' },
  delft: { label: 'Delft', color: '#27438F', ink: '#EFF2FB', accent: '#27438F' },
  oxblood: { label: 'Oxblood', color: '#7A2430', ink: '#FBEFEF', accent: '#7A2430' },
  moss: { label: 'Moss', color: '#5A6B2F', ink: '#F6F8EC', accent: '#5A6B2F' },
  blush: { label: 'Blush', color: '#E3B4AE', ink: '#3A1B18', accent: '#A35A52' },
  ink: { label: 'Ink', color: '#20262E', ink: '#EEF1F5', accent: '#20262E' },
} as const;

export type Paint = keyof typeof PAINTS;

export const PAINT_NAMES = Object.keys(PAINTS) as [Paint, ...Paint[]];

/** Makes everything inside, including primary buttons, wear this paint. */
export function paintStyle(paint: Paint): CSSProperties {
  return {
    '--primary': PAINTS[paint].color,
    '--primary-foreground': PAINTS[paint].ink,
    '--paint-accent': PAINTS[paint].accent,
  } as CSSProperties;
}

/** The first paint no client has yet, so new clients start out distinct. */
export function nextPaint(used: readonly Paint[]): Paint {
  return PAINT_NAMES.find((name) => !used.includes(name)) ?? PAINT_NAMES[0];
}
