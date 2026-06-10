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

export const PLANS: Plan[] = [
  {
    tier: 'free',
    name: 'Free',
    tagline: 'For every Muslim, every mosque.',
    priceMonthly: 0,
    priceYearly: 0,
    currency: 'USD',
    cta: 'Get the app',
    features: [
      'Add and join nearby mosques',
      'Accurate Adhan and Iqamah times',
      'Push notifications per prayer',
      'Qibla compass + Hijri date',
      'Q&A answered by verified scholars',
      'Multilingual (English, Arabic, Urdu)',
    ],
  },
  {
    tier: 'pro',
    name: 'Pro',
    tagline: 'Run your mosque from one place.',
    priceMonthly: 19,
    priceYearly: 190,
    currency: 'USD',
    highlight: true,
    cta: 'Start Pro',
    features: [
      'Everything in Free',
      'Team roles & invitations',
      'Iqamah rules + per-day overrides',
      'Events with RSVPs and reminders',
      'Multilingual announcements + push',
      'Member insights & engagement stats',
      'Custom branding (logo, banner, accent)',
    ],
  },
  {
    tier: 'custom',
    name: 'Custom',
    tagline: 'Built around your mosque or trust.',
    priceMonthly: null,
    priceYearly: null,
    currency: 'USD',
    cta: 'Contact us',
    features: [
      'Everything in Pro',
      'Multi-mosque organisations & federations',
      'Hifz / class management, attendance',
      'Custom forms (Nikah, Janazah, donations)',
      'API and webhooks',
      'Priority support and SLA',
    ],
  },
];
