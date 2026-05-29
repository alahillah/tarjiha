import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Database } from '@tarjiha/supabase';
import type { LocalPhoto } from '@/lib/mosques';

type CalcMethod = Database['public']['Enums']['calc_method'];
type AsrSchool = Database['public']['Enums']['asr_school'];

export type AddMosqueDraft = {
  // location step
  lat: number | null;
  lng: number | null;
  // details step
  nameEn: string;
  nameAr: string;
  nameUr: string;
  descriptionEn: string;
  descriptionAr: string;
  descriptionUr: string;
  address: string;
  city: string;
  countryCode: string;
  timezone: string;
  calcMethod: CalcMethod;
  asrSchool: AsrSchool;
  contactEmail: string;
  contactPhone: string;
  websiteUrl: string;
  // photos step
  photos: LocalPhoto[];
};

export const EMPTY_DRAFT: AddMosqueDraft = {
  lat: null,
  lng: null,
  nameEn: '',
  nameAr: '',
  nameUr: '',
  descriptionEn: '',
  descriptionAr: '',
  descriptionUr: '',
  address: '',
  city: '',
  countryCode: '',
  timezone: '',
  calcMethod: 'muslim_world_league',
  asrSchool: 'standard',
  contactEmail: '',
  contactPhone: '',
  websiteUrl: '',
  photos: [],
};

type Ctx = {
  draft: AddMosqueDraft;
  patch: (p: Partial<AddMosqueDraft>) => void;
  reset: () => void;
};

const AddMosqueContext = createContext<Ctx | null>(null);

const DRAFT_STORAGE_KEY = '@tarjiha/add-mosque-draft';

export function AddMosqueProvider({ children }: { children: ReactNode }) {
  const [draft, setDraft] = useState<AddMosqueDraft>(EMPTY_DRAFT);
  const hydrated = useRef(false);

  // Hydrate any in-progress draft so the multi-step form survives navigation,
  // backgrounding or an app restart instead of living only in memory.
  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(DRAFT_STORAGE_KEY)
      .then((raw) => {
        if (active && raw) {
          try {
            setDraft({ ...EMPTY_DRAFT, ...(JSON.parse(raw) as Partial<AddMosqueDraft>) });
          } catch {
            // ignore corrupt draft
          }
        }
      })
      .finally(() => {
        hydrated.current = true;
      });
    return () => {
      active = false;
    };
  }, []);

  // Persist on every change once hydration has completed.
  useEffect(() => {
    if (!hydrated.current) return;
    AsyncStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft)).catch(() => {});
  }, [draft]);

  const value = useMemo<Ctx>(
    () => ({
      draft,
      patch: (p) => setDraft((prev) => ({ ...prev, ...p })),
      reset: () => {
        setDraft(EMPTY_DRAFT);
        AsyncStorage.removeItem(DRAFT_STORAGE_KEY).catch(() => {});
      },
    }),
    [draft]
  );
  return <AddMosqueContext.Provider value={value}>{children}</AddMosqueContext.Provider>;
}

export function useAddMosque(): Ctx {
  const ctx = useContext(AddMosqueContext);
  if (!ctx) throw new Error('useAddMosque must be used within AddMosqueProvider');
  return ctx;
}
