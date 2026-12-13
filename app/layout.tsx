import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { Jost, Marcellus } from 'next/font/google';
import { Analytics } from '@vercel/analytics/next';
import './globals.css';

const marcellus = Marcellus({
  weight: '400',
  subsets: ['latin'],
  variable: '--font-marcellus',
});
const jost = Jost({ subsets: ['latin'], variable: '--font-jost' });

export const metadata: Metadata = {
  title: 'Maison',
  description: 'Interior design project management',
};

export const viewport: Viewport = {
  colorScheme: 'light',
  viewportFit: 'cover',
  themeColor: '#ffffff',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${marcellus.variable} ${jost.variable}`}>
      {/* Fixed, like FlowPanel: iOS 26 shifts an in-flow 100%-height body up
          under the Dynamic Island, so the safe-area padding misses. */}
      <body className="fixed inset-0 flex flex-col overflow-hidden antialiased">
        {children}
        {process.env.NODE_ENV === 'production' && <Analytics />}
      </body>
    </html>
  );
}
