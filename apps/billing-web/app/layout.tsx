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

const SITE_URL = 'https://tarjiha.com';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default:
      'Tarjiha — Mosque Management System & Masjid App | Prayer Times, Events, Community',
    template: '%s · Tarjiha',
  },
  description:
    'Tarjiha is the mosque management system and masjid app in one: accurate prayer & iqamah times, adhan notifications, qibla compass, Q&A with verified scholars, plus events, announcements, team roles and insights for mosque committees.',
  keywords: [
    'mosque management system',
    'masjid management software',
    'mosque app',
    'masjid app',
    'prayer times app',
    'iqamah times',
    'adhan notifications',
    'qibla compass',
    'mosque events',
    'masjid announcements',
    'islamic community app',
    'mosque committee software',
  ],
  alternates: { canonical: '/' },
  openGraph: {
    title: 'Tarjiha — Mosque Management System & Masjid App',
    description:
      'Accurate prayer & iqamah times, adhan notifications, qibla, scholar-answered Q&A — plus events, announcements, team roles and insights for the committee that runs the mosque.',
    url: SITE_URL,
    siteName: 'Tarjiha',
    type: 'website',
    locale: 'en_US',
    images: [
      {
        url: '/brand/tarjiha-lockup-2400.png',
        width: 2400,
        height: 1260,
        alt: 'Tarjiha — the mosque management system for the modern masjid',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Tarjiha — Mosque Management System & Masjid App',
    description:
      'Prayer & iqamah times, adhan notifications, qibla, scholar Q&A, events, announcements and team management for masjids.',
    images: ['/brand/tarjiha-lockup-2400.png'],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  icons: {
    icon: [
      { url: '/brand/favicon-32.png', sizes: '32x32', type: 'image/png' },
      { url: '/brand/favicon-16.png', sizes: '16x16', type: 'image/png' },
    ],
    apple: '/brand/apple-touch-icon.png',
  },
};

const structuredData = [
  {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    '@id': `${SITE_URL}/#organization`,
    name: 'Tarjiha',
    url: SITE_URL,
    logo: `${SITE_URL}/brand/tarjiha-mark-512.png`,
    description:
      'Tarjiha builds the mosque management system and masjid community app: prayer times, adhan notifications, events, announcements and committee tools.',
    email: 'hello@tarjiha.com',
  },
  {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': `${SITE_URL}/#website`,
    url: SITE_URL,
    name: 'Tarjiha',
    publisher: { '@id': `${SITE_URL}/#organization` },
  },
  {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: 'Tarjiha',
    applicationCategory: 'LifestyleApplication',
    operatingSystem: 'iOS, Android',
    description:
      'Mosque management system and masjid app: accurate prayer & iqamah times, adhan notifications, qibla compass, Q&A answered by verified scholars, events with RSVPs, multilingual announcements, team roles and member insights.',
    offers: [
      {
        '@type': 'Offer',
        name: 'Community',
        price: '0',
        priceCurrency: 'USD',
      },
      {
        '@type': 'Offer',
        name: 'Masjid Pro',
        price: '19',
        priceCurrency: 'USD',
        priceSpecification: {
          '@type': 'UnitPriceSpecification',
          price: '19',
          priceCurrency: 'USD',
          billingIncrement: 1,
          unitText: 'month',
        },
      },
    ],
    publisher: { '@id': `${SITE_URL}/#organization` },
  },
];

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
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
        />
      </body>
    </html>
  );
}
