import { NextResponse } from 'next/server';
import { getSharedPhoto } from '@/lib/services/share';

/**
 * A photo on a client page. Served only while the token still shares the
 * piece's project, and cached briefly, so turning sharing off takes hold.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ token: string; itemId: string }> }
) {
  const { token, itemId } = await params;
  const photo = await getSharedPhoto(token, itemId);
  if (!photo) return new NextResponse('Not found', { status: 404 });

  return new NextResponse(photo.stream, {
    headers: {
      'Content-Type': photo.contentType,
      'Cache-Control': 'private, max-age=300',
    },
  });
}
