import enCommon from './en/common.json';
import enAuth from './en/auth.json';
import arCommon from './ar/common.json';
import arAuth from './ar/auth.json';
import urCommon from './ur/common.json';
import urAuth from './ur/auth.json';

import type { Locale } from '../constants';

export const NAMESPACES = ['common', 'auth'] as const;
export type Namespace = (typeof NAMESPACES)[number];

export type Resources = {
  common: typeof enCommon;
  auth: typeof enAuth;
};

export const resources: Record<Locale, Resources> = {
  en: { common: enCommon, auth: enAuth },
  ar: { common: arCommon, auth: arAuth },
  ur: { common: urCommon, auth: urAuth },
};
