import { NextResponse } from 'next/server';
import { getServices } from '@/lib/services';

/**
 * A piece's photo, for its owner only. The URL carries `?v=` (a fingerprint
 * of the stored photo), so a replaced photo gets a new URL and this one can
 * be cached privately.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ itemId: string }> }
) {
  const { furniture } = await getServices();
  const { itemId } = await params;

  const photo = await furniture.getPhoto(itemId);
  if (!photo) {
    return NextResponse.json({ error: 'Photo not found' }, { status: 404 });
  }

  return new NextResponse(photo.stream, {
    headers: {
      'Content-Type': photo.contentType,
      'Cache-Control': 'private, max-age=31536000, immutable',
    },
  });
}
