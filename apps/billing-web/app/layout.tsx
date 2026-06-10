import type { Metadata } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';
import './globals.css';
import { SiteHeader } from '@/components/site-header';
import { SiteFooter } from '@/components/site-footer';
import { JsonLd, OG_IMAGE, SITE_URL } from '@/lib/seo';

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
});

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default:
      'Tarjiha — Mosque Management System & Masjid App | Prayer Times, Events, Community',
    template: '%s · Tarjiha',
  },
  description:
    'Tarjiha is the mosque management system and masjid app in one: accurate prayer & iqamah times, location-aware adhan notifications, qibla compass, adhkar, Q&A with verified scholars — plus events, announcements, committee roles, insights and branding for the team that runs the mosque.',
  applicationName: 'Tarjiha',
  category: 'Mosque Management Software',
  keywords: [
    'mosque management system',
    'masjid management software',
    'mosque management software',
    'mosque app',
    'masjid app',
    'prayer times app',
    'iqamah times app',
    'adhan notifications',
    'salah times',
    'namaz timings app',
    'qibla compass app',
    'mosque events software',
    'masjid announcements',
    'islamic community app',
    'mosque committee software',
    'ask imam app',
    'adhkar app',
  ],
  alternates: { canonical: '/' },
  openGraph: {
    title: 'Tarjiha — Mosque Management System & Masjid App',
    description:
      'Accurate prayer & iqamah times, location-aware adhan notifications, qibla, adhkar, scholar-answered Q&A — plus events, announcements, committee roles, insights and branding for the team that runs the mosque.',
    url: SITE_URL,
    siteName: 'Tarjiha',
    type: 'website',
    locale: 'en_US',
    images: [
      {
        url: OG_IMAGE,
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
      'Prayer & iqamah times, adhan notifications, qibla, scholar Q&A, events, announcements, insights and team management for masjids.',
    images: [OG_IMAGE],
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

// Site-wide entities. SoftwareApplication offers must stay in sync with
// lib/plans.ts; FAQ/Breadcrumb markup lives on the individual pages.
const structuredData = [
  {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    '@id': `${SITE_URL}/#organization`,
    name: 'Tarjiha',
    url: SITE_URL,
    logo: `${SITE_URL}/brand/tarjiha-mark-512.png`,
    description:
      'Tarjiha builds the mosque management system and masjid community app: accurate prayer times, adhan notifications, scholar Q&A, events, announcements and committee tools.',
    email: 'hello@tarjiha.com',
  },
  {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': `${SITE_URL}/#website`,
    url: SITE_URL,
    name: 'Tarjiha',
    description:
      'Mosque management system and masjid app: prayer & iqamah times, notifications, Q&A, events, announcements and committee tools.',
    publisher: { '@id': `${SITE_URL}/#organization` },
  },
  {
    '@context': 'https://schema.org',
    '@type': 'MobileApplication',
    '@id': `${SITE_URL}/#app`,
    name: 'Tarjiha',
    applicationCategory: 'LifestyleApplication',
    applicationSubCategory: 'Mosque Management System',
    operatingSystem: 'iOS, Android',
    description:
      'Mosque management system and masjid app: accurate prayer & iqamah times with 13 calculation methods, location-aware adhan notifications, qibla compass, Hijri calendar, adhkar library, Q&A answered by verified scholars, events with RSVPs, multilingual announcements, committee roles, member insights and custom branding.',
    inLanguage: ['en', 'ar', 'ur'],
    offers: [
      {
        '@type': 'Offer',
        name: 'Community',
        price: '0',
        priceCurrency: 'USD',
        description:
          'Free forever for worshippers and mosques: prayer & iqamah times, notifications, qibla, adhkar and scholar Q&A.',
      },
      {
        '@type': 'Offer',
        name: 'Masjid Pro',
        price: '19',
        priceCurrency: 'USD',
        description:
          'Per-mosque subscription: committee roles, special-day overrides, events with RSVPs, push announcements, member insights and custom branding.',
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
        <JsonLd data={structuredData} />
      </body>
    </html>
  );
}
