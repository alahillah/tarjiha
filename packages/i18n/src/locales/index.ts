import enCommon from './en/common.json';
import enAuth from './en/auth.json';
import enOnboarding from './en/onboarding.json';
import enMosque from './en/mosque.json';
import enQibla from './en/qibla.json';
import enStaff from './en/staff.json';
import enMore from './en/more.json';
import enFeed from './en/feed.json';
import arCommon from './ar/common.json';
import arAuth from './ar/auth.json';
import arOnboarding from './ar/onboarding.json';
import arMosque from './ar/mosque.json';
import arQibla from './ar/qibla.json';
import arStaff from './ar/staff.json';
import arMore from './ar/more.json';
import arFeed from './ar/feed.json';
import urCommon from './ur/common.json';
import urAuth from './ur/auth.json';
import urOnboarding from './ur/onboarding.json';
import urMosque from './ur/mosque.json';
import urQibla from './ur/qibla.json';
import urStaff from './ur/staff.json';
import urMore from './ur/more.json';
import urFeed from './ur/feed.json';

import type { Locale } from '../constants';

export const NAMESPACES = ['common', 'auth', 'onboarding', 'mosque', 'qibla', 'staff', 'more', 'feed'] as const;
export type Namespace = (typeof NAMESPACES)[number];

export type Resources = {
  common: typeof enCommon;
  auth: typeof enAuth;
  onboarding: typeof enOnboarding;
  mosque: typeof enMosque;
  qibla: typeof enQibla;
  staff: typeof enStaff;
  more: typeof enMore;
  feed: typeof enFeed;
};

export const resources: Record<Locale, Resources> = {
  en: { common: enCommon, auth: enAuth, onboarding: enOnboarding, mosque: enMosque, qibla: enQibla, staff: enStaff, more: enMore, feed: enFeed },
  ar: { common: arCommon, auth: arAuth, onboarding: arOnboarding, mosque: arMosque, qibla: arQibla, staff: arStaff, more: arMore, feed: arFeed },
  ur: { common: urCommon, auth: urAuth, onboarding: urOnboarding, mosque: urMosque, qibla: urQibla, staff: urStaff, more: urMore, feed: urFeed },
};
