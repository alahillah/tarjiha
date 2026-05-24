import type { Metadata } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';
import './globals.css';
import { SiteHeader } from '@/components/site-header';
import { SiteFooter } from '@/components/site-footer';

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
});

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
});

export const metadata: Metadata = {
  metadataBase: new URL('https://tarjiha.com'),
  title: {
    default: 'Tarjiha — Prayer times, events & community for every masjid',
    template: '%s · Tarjiha',
  },
  description:
    'Tarjiha helps masjids share accurate prayer & iqamah timings, send notifications, manage committee members and run events — all from one simple dashboard.',
  openGraph: {
    title: 'Tarjiha — Built for masjids',
    description:
      'Prayer timings, iqamah, notifications, events and committee management for masjids.',
    url: 'https://tarjiha.com',
    siteName: 'Tarjiha',
    type: 'website',
  },
  icons: { icon: '/favicon.ico' },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-[--background] text-[--foreground]">
        <SiteHeader />
        <main className="flex-1">{children}</main>
        <SiteFooter />
      </body>
    </html>
  );
}
