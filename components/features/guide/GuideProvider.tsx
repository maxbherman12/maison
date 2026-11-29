'use client';

import { createContext, useContext, useRef, useState, type ReactNode } from 'react';
import { markGuideSeen } from '@/lib/actions/settings';
import { useAction } from '@/lib/actions/use-action';
import { Guide } from './Guide';

interface GuideContextValue {
  openGuide: () => void;
}

const GuideContext = createContext<GuideContextValue | null>(null);

/**
 * Owns the "How Maison works" guide. It opens by itself when `initialOpen` is
 * set (an account that has never closed it), and `openGuide` reopens it from
 * Help. Only closing the automatic opening records it as seen; if that save
 * fails, the guide simply opens again next time.
 */
export function GuideProvider({
  initialOpen,
  children,
}: {
  initialOpen: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(initialOpen);
  const unseen = useRef(initialOpen);
  const { run } = useAction();

  function close() {
    setOpen(false);
    if (unseen.current) {
      unseen.current = false;
      run(markGuideSeen);
    }
  }

  return (
    <GuideContext value={{ openGuide: () => setOpen(true) }}>
      {children}
      {open && <Guide onClose={close} />}
    </GuideContext>
  );
}

export function useGuide(): GuideContextValue {
  const guide = useContext(GuideContext);
  if (!guide) throw new Error('useGuide requires a GuideProvider');
  return guide;
}
