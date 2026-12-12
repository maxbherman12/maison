'use client';

import { useState } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { authClient } from '@/lib/auth/client';
import { PAINT_NAMES, PAINTS } from '@/lib/domain/paints';

interface SignInPanelProps {
  error?: string;
  redirectTo: string;
}

export function SignInPanel({ error, redirectTo }: SignInPanelProps) {
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<string | null>(
    error
      ? 'We couldn’t sign you in. If your Google account is not on the allowlist, ask the owner to add it.'
      : null
  );

  async function handleSignIn() {
    setPending(true);
    setMessage(null);

    const result = await authClient.signIn.social({
      provider: 'google',
      callbackURL: redirectTo,
      errorCallbackURL: `/sign-in?next=${encodeURIComponent(redirectTo)}`,
    });

    if (result.error) {
      setMessage(result.error.message ?? 'Unable to sign in. Please try again.');
      setPending(false);
    }
  }

  return (
    <main className="grid min-h-0 flex-1 grid-rows-[28vh_minmax(0,1fr)] md:grid-cols-2 md:grid-rows-1">
      <PaintStripes />
      <div className="flex items-center justify-center px-6 py-10">
        <div className="w-full max-w-sm">
          <p className="font-serif text-amount">Maison</p>
          <p className="mt-3 text-muted-foreground">
            Interior design project management. Sign in to continue.
          </p>

          {message && <Alert className="mt-6">{message}</Alert>}

          <Button
            type="button"
            size="xl"
            className="mt-8 w-full"
            disabled={pending}
            onClick={handleSignIn}
          >
            {pending ? 'Redirecting…' : 'Continue with Google'}
          </Button>

          <p className="mt-4 text-center text-label text-muted-foreground">
            Access is limited to invited accounts.
          </p>
        </div>
      </div>
    </main>
  );
}

/** Every paint a client can own, painting down one after another. */
function PaintStripes() {
  return (
    <div aria-hidden="true" className="flex">
      {PAINT_NAMES.map((name, index) => (
        <span
          key={name}
          className="flex-1 motion-safe:animate-paint-down"
          style={{
            background: PAINTS[name].color,
            animationDelay: `${120 + index * 90}ms`,
            animationFillMode: 'backwards',
          }}
        />
      ))}
    </div>
  );
}
