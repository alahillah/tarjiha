import enCommon from './en/common.json';
import enAuth from './en/auth.json';
import enOnboarding from './en/onboarding.json';
import enMosque from './en/mosque.json';
import arCommon from './ar/common.json';
import arAuth from './ar/auth.json';
import arOnboarding from './ar/onboarding.json';
import arMosque from './ar/mosque.json';
import urCommon from './ur/common.json';
import urAuth from './ur/auth.json';
import urOnboarding from './ur/onboarding.json';
import urMosque from './ur/mosque.json';

import type { Locale } from '../constants';

export const NAMESPACES = ['common', 'auth', 'onboarding', 'mosque'] as const;
export type Namespace = (typeof NAMESPACES)[number];

export type Resources = {
  common: typeof enCommon;
  auth: typeof enAuth;
  onboarding: typeof enOnboarding;
  mosque: typeof enMosque;
};

export const resources: Record<Locale, Resources> = {
  en: { common: enCommon, auth: enAuth, onboarding: enOnboarding, mosque: enMosque },
  ar: { common: arCommon, auth: arAuth, onboarding: arOnboarding, mosque: arMosque },
  ur: { common: urCommon, auth: urAuth, onboarding: urOnboarding, mosque: urMosque },
};
