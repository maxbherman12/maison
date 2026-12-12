'use client';

import { useEffect, useId, useState } from 'react';
import { Camera } from 'lucide-react';
import { removeFurniturePhoto, setFurniturePhoto } from '@/lib/actions/furniture';
import { useAction } from '@/lib/actions/use-action';
import { furniturePhotoUrl, MAX_PHOTO_BYTES, PHOTO_MAX_EDGE } from '@/lib/domain/photos';
import { cn } from '@/lib/utils';

/**
 * Shrinks a photo from the camera or library to a JPEG no longer than
 * `PHOTO_MAX_EDGE` on its long edge, so the server stores small files and
 * needs no image library.
 */
export async function resizePhoto(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const scale = Math.min(1, PHOTO_MAX_EDGE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d')?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/jpeg', 0.82)
  );
  if (!blob) throw new Error('This photo could not be read.');
  if (blob.size > MAX_PHOTO_BYTES) throw new Error('That photo is too large.');
  return blob;
}

/** Wraps a resized photo for `setFurniturePhoto`. */
export function photoForm(photo: Blob): FormData {
  const form = new FormData();
  form.set('photo', photo, 'photo.jpg');
  return form;
}

/** The picker itself: a square preview, then Add or Replace, and Remove. */
function PhotoPicker({
  src,
  busy,
  error,
  onPick,
  onRemove,
}: {
  src: string | null;
  busy: boolean;
  error: string | null;
  onPick: (file: File) => void;
  onRemove: () => void;
}) {
  const inputId = useId();

  return (
    <div className="flex items-center gap-4">
      <label
        htmlFor={inputId}
        className={cn(
          'grid size-20 shrink-0 cursor-pointer place-items-center overflow-hidden border border-border bg-muted text-muted-foreground',
          busy && 'opacity-50'
        )}
      >
        {src ? (
          <img src={src} alt="" className="size-full object-cover motion-safe:animate-rise" />
        ) : (
          <Camera className="size-5" aria-hidden="true" />
        )}
      </label>
      <div className="min-w-0 text-label">
        <p className="text-muted-foreground">Photo</p>
        <div className="flex gap-4">
          <label
            htmlFor={inputId}
            className="inline-flex min-h-11 cursor-pointer items-center underline underline-offset-3 has-disabled:opacity-50 md:min-h-8"
          >
            {busy ? 'Saving…' : src ? 'Replace' : 'Add photo'}
            <input
              id={inputId}
              type="file"
              accept="image/*"
              disabled={busy}
              className="sr-only"
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = '';
                if (file) onPick(file);
              }}
            />
          </label>
          {src && !busy && (
            <button
              type="button"
              onClick={onRemove}
              className="min-h-11 underline underline-offset-3 md:min-h-8"
            >
              Remove
            </button>
          )}
        </div>
        {error && <p className="text-destructive">{error}</p>}
      </div>
    </div>
  );
}

/** A saved piece's photo: picking one uploads it straight away. */
export function ItemPhotoField({
  itemId,
  photoVersion,
}: {
  itemId: string;
  photoVersion: string | null;
}) {
  const { run, pending, error } = useAction();
  const [resizeError, setResizeError] = useState<string | null>(null);
  const [resizing, setResizing] = useState(false);

  async function pick(file: File) {
    setResizeError(null);
    setResizing(true);
    try {
      const photo = await resizePhoto(file);
      run(() => setFurniturePhoto(itemId, photoForm(photo)));
    } catch (problem) {
      setResizeError(problem instanceof Error ? problem.message : 'That photo could not be read.');
    } finally {
      setResizing(false);
    }
  }

  return (
    <PhotoPicker
      src={photoVersion ? furniturePhotoUrl(itemId, photoVersion) : null}
      busy={pending || resizing}
      error={resizeError ?? error}
      onPick={pick}
      onRemove={() => run(() => removeFurniturePhoto(itemId))}
    />
  );
}

/** A photo for a piece not saved yet: kept here, uploaded once it is. */
export function DraftPhotoField({
  photo,
  onChange,
}: {
  photo: Blob | null;
  onChange: (photo: Blob | null) => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const preview = useObjectUrl(photo);

  return (
    <PhotoPicker
      src={preview}
      busy={busy}
      error={error}
      onPick={async (file) => {
        setError(null);
        setBusy(true);
        try {
          onChange(await resizePhoto(file));
        } catch (problem) {
          setError(problem instanceof Error ? problem.message : 'That photo could not be read.');
        } finally {
          setBusy(false);
        }
      }}
      onRemove={() => onChange(null)}
    />
  );
}

/** A preview URL for a local file, revoked when it changes or unmounts. */
function useObjectUrl(blob: Blob | null): string | null {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!blob) {
      setUrl(null);
      return;
    }
    const next = URL.createObjectURL(blob);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [blob]);
  return url;
}
