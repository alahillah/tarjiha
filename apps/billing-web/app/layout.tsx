import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Tarjiha — Mosque Management for the Ummah',
  description:
    'Connect Muslims to their local mosques. Free for everyone, with Pro and Custom tiers for verified mosques.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
