import { appIcon } from '@/lib/brand/app-icon';

export const contentType = 'image/png';

/** The browser tab icon, plus the sizes the web app manifest asks for. */
export function generateImageMetadata() {
  return [
    { id: 'tab', size: { width: 32, height: 32 }, contentType },
    { id: '192', size: { width: 192, height: 192 }, contentType },
    { id: '512', size: { width: 512, height: 512 }, contentType },
    { id: 'maskable', size: { width: 512, height: 512 }, contentType },
  ];
}

export default async function Icon({ id }: { id: Promise<string> }) {
  const which = await id;
  if (which === 'maskable') return appIcon(512, { padded: true });
  return appIcon(which === 'tab' ? 32 : Number(which));
}
