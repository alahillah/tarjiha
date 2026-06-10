export type PlanTier = 'free' | 'pro' | 'custom';

export type BillingInterval = 'monthly' | 'yearly';

export type Plan = {
  tier: PlanTier;
  name: string;
  tagline: string;
  priceMonthly: number | null;
  priceYearly: number | null;
  currency: string;
  features: string[];
  highlight?: boolean;
  cta: string;
};

// Feature lists must mirror what the app actually ships:
// free = everything ungated, pro = the six ProFeature gates in
// apps/mobile/lib/entitlements.ts, custom = pro + service-level commitments.
export const PLANS: Plan[] = [
  {
    tier: 'free',
    name: 'Community',
    tagline: 'For every Muslim, every mosque.',
    priceMonthly: 0,
    priceYearly: 0,
    currency: 'USD',
    cta: 'Get the app',
    features: [
      'Find, join and add nearby mosques',
      'Accurate adhan & iqamah timetable',
      'Location-aware prayer notifications',
      'Qibla compass + Hijri calendar',
      'Adhkar library with audio & progress',
      'Q&A answered by verified scholars',
      'English, Arabic & Urdu with full RTL',
      'Mosque claiming & verified badge',
    ],
  },
  {
    tier: 'pro',
    name: 'Masjid Pro',
    tagline: 'Run your mosque from one place.',
    priceMonthly: 19,
    priceYearly: 190,
    currency: 'USD',
    highlight: true,
    cta: 'Start Pro',
    features: [
      'Everything in Community',
      'Committee roles & in-app invitations',
      'Special-day adhan & iqamah overrides',
      'Events with RSVPs and capacity',
      'Multilingual announcements with push',
      'Member insights & push delivery stats',
      'Custom branding — logo, banner, accent',
    ],
  },
  {
    tier: 'custom',
    name: 'Enterprise',
    tagline: 'For organisations that run several masjids.',
    priceMonthly: null,
    priceYearly: null,
    currency: 'USD',
    cta: 'Contact us',
    features: [
      'Everything in Masjid Pro',
      'Volume pricing across multiple masjids',
      'Hands-on onboarding & timetable migration',
      'Custom invoicing & procurement',
      'Priority support with a named contact',
      'Early access to new features',
    ],
  },
];
