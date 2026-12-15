import { ImageResponse } from 'next/og';
import { PAINTS } from '@/lib/domain/paints';

/** The stripes along the foot of the icon: the paints clients choose from. */
const BAND = [PAINTS.verdigris, PAINTS.ochre, PAINTS.aubergine, PAINTS.blush];

/**
 * Maison's app icon: a square-cornered "M" on ink above a band of paints.
 * Drawn as a path rather than set in Marcellus, so building it fetches no font.
 */
export function appIcon(size: number, { padded = false } = {}) {
  // Maskable and Apple icons get cropped, so their mark sits further in.
  const inset = padded ? 0.2 : 0.12;
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          background: PAINTS.ink.color,
        }}
      >
        <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <svg
            width={size * (1 - inset * 2)}
            height={size * (1 - inset * 2) * 0.72}
            viewBox="0 0 100 72"
          >
            <path
              d="M6 72V0h12l32 40L82 0h12v72H82V20L50 60 18 20v52z"
              fill={PAINTS.ink.ink}
            />
          </svg>
        </div>
        <div style={{ display: 'flex', height: size * (padded ? 0.16 : 0.14) }}>
          {BAND.map((paint) => (
            <div key={paint.label} style={{ flex: 1, background: paint.color }} />
          ))}
        </div>
      </div>
    ),
    { width: size, height: size }
  );
}
