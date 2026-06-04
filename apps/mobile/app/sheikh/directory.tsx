import { useCallback, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  I18nManager,
  Pressable,
  ScrollView,
  TextInput,
  View,
} from 'react-native';
import { Stack as NavStack, router, useFocusEffect } from 'expo-router';
import { MaterialIcons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';

import { Card, Stack, Text } from '@tarjiha/ui';

import { type AppLocale, type VerifiedSheikh, listVerifiedSheikhs } from '@/lib/qa';

type Theme = ReturnType<typeof useUnistyles>['theme'];

// Chevrons are the one glyph that must flip for Arabic/Urdu RTL layouts.
const CHEVRON = I18nManager.isRTL ? 'chevron-left' : 'chevron-right';

function initials(source: string): string {
  const parts = source.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '؟';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export default function SheikhDirectoryScreen() {
  const { t, i18n } = useTranslation('qa');
  const { t: tc } = useTranslation('common');
  const { theme } = useUnistyles();
  const [loading, setLoading] = useState(true);
  const [sheikhs, setSheikhs] = useState<VerifiedSheikh[]>([]);
  const [query, setQuery] = useState('');

  // Default the directory to scholars who answer in the user's language, with an
  // "All languages" escape. Falls back to All if nobody speaks it (so the first
  // view is never empty). Only the initial default is auto-set — after the list
  // loads, the choice is the user's.
  const myLang = useMemo<AppLocale>(() => {
    const l = (i18n.language || '').slice(0, 2).toLowerCase();
    return l === 'ar' || l === 'ur' ? (l as AppLocale) : 'en';
  }, [i18n.language]);
  const [langFilter, setLangFilter] = useState<AppLocale | null>(myLang);
  const didInitFilter = useRef(false);

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      (async () => {
        try {
          const list = await listVerifiedSheikhs();
          if (cancelled) return;
          setSheikhs(list);
          if (!didInitFilter.current) {
            didInitFilter.current = true;
            const speaksMine = list.some((s) => (s.languages ?? []).includes(myLang));
            if (!speaksMine) setLangFilter(null);
          }
        } catch {
          // ignore — the empty state covers a failed/empty fetch
        } finally {
          if (!cancelled) setLoading(false);
        }
      })();
      return () => {
        cancelled = true;
      };
    }, [myLang]),
  );

  const askPool = () => router.push({ pathname: '/qa/ask', params: { scope: 'independent' } });
  const ask = (sheikhId: string) =>
    router.push({ pathname: '/qa/ask', params: { scope: 'independent', sheikhId } });

  // Surface scholars who are taking questions first, then alphabetical.
  const sorted = useMemo(
    () =>
      [...sheikhs].sort((a, b) => {
        if (a.accepting_questions !== b.accepting_questions) {
          return a.accepting_questions ? -1 : 1;
        }
        return a.display_name.localeCompare(b.display_name);
      }),
    [sheikhs],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return sorted.filter((s) => {
      if (langFilter && !(s.languages ?? []).includes(langFilter)) return false;
      if (!q) return true;
      return [
        s.display_name,
        s.qualifications,
        s.bio,
        s.madhhab,
        s.approach,
        s.affiliation,
        ...(s.topics ?? []),
      ]
        .filter(Boolean)
        .some((field) => String(field).toLowerCase().includes(q));
    });
  }, [sorted, query, langFilter]);

  // Show the language filter only when the verified scholars actually span more
  // than one language — otherwise it's just noise.
  const presentLangs = useMemo(() => {
    const order: AppLocale[] = ['en', 'ar', 'ur'];
    const set = new Set<AppLocale>();
    for (const s of sheikhs) for (const l of s.languages ?? []) set.add(l);
    return order.filter((l) => set.has(l));
  }, [sheikhs]);

  const availableCount = useMemo(
    () => sheikhs.filter((s) => s.accepting_questions).length,
    [sheikhs],
  );

  const showSearch = sheikhs.length > 5;

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <NavStack.Screen options={{ title: t('messages.newQuestion'), headerShown: true }} />
      <ScrollView
        contentContainerStyle={{
          padding: theme.spacing.xl,
          gap: theme.spacing.lg,
          paddingBottom: theme.spacing['3xl'],
        }}
        keyboardShouldPersistTaps="handled"
      >
        <Text variant="bodyMuted">{t('sheikh.directorySubtitle')}</Text>

        <PoolCard
          theme={theme}
          title={t('ask.openPool')}
          subtitle={t('sheikh.poolSubtitle')}
          onPress={askPool}
        />

        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: theme.spacing.sm,
          }}
        >
          <Text
            variant="label"
            style={{
              color: theme.colors.textMuted,
              letterSpacing: 0.4,
              textTransform: 'uppercase',
            }}
          >
            {t('sheikh.orChoose')}
          </Text>
          {!loading && availableCount > 0 ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
              <View
                style={{
                  width: 7,
                  height: 7,
                  borderRadius: 4,
                  backgroundColor: theme.colors.success,
                }}
              />
              <Text variant="caption">{t('sheikh.availableCount', { count: availableCount })}</Text>
            </View>
          ) : null}
        </View>

        {presentLangs.length > 1 ? (
          <LanguageFilter
            theme={theme}
            langs={presentLangs}
            value={langFilter}
            onChange={setLangFilter}
            allLabel={t('sheikh.allLanguages')}
            nameOf={(l) => tc(`language.${l}` as const)}
          />
        ) : null}

        {showSearch ? (
          <SearchBar
            theme={theme}
            value={query}
            onChange={setQuery}
            placeholder={t('sheikh.searchPlaceholder')}
          />
        ) : null}

        {loading ? (
          <View style={{ paddingVertical: theme.spacing.xl, alignItems: 'center' }}>
            <ActivityIndicator color={theme.colors.brand} />
          </View>
        ) : filtered.length === 0 ? (
          <EmptyState
            theme={theme}
            message={query.trim().length > 0 ? t('sheikh.noResults') : t('sheikh.noSheikhs')}
            searching={query.trim().length > 0}
          />
        ) : (
          <Stack gap="md">
            {filtered.map((s) => (
              <SheikhCard
                key={s.user_id}
                theme={theme}
                sheikh={s}
                statusLabel={
                  s.accepting_questions ? t('sheikh.accepting') : t('sheikh.notAccepting')
                }
                onAsk={() => ask(s.user_id)}
              />
            ))}
          </Stack>
        )}
      </ScrollView>
    </View>
  );
}

// The fast-path: route the question to the first available scholar.
function PoolCard({
  theme,
  title,
  subtitle,
  onPress,
}: {
  theme: Theme;
  title: string;
  subtitle: string;
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button">
      {({ pressed }) => (
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: theme.spacing.md,
            padding: theme.spacing.lg,
            borderRadius: theme.radii.lg,
            borderWidth: 1,
            borderColor: theme.colors.brand,
            backgroundColor: theme.colors.brandSoft,
            opacity: pressed ? 0.9 : 1,
          }}
        >
          <View
            style={{
              width: 48,
              height: 48,
              borderRadius: 24,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: theme.colors.brand,
            }}
          >
            <MaterialIcons name="bolt" size={26} color={theme.colors.textOnBrand} />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Text variant="headingSm" style={{ color: theme.colors.brandStrong }}>
              {title}
            </Text>
            <Text variant="caption" style={{ color: theme.colors.brandStrong }}>
              {subtitle}
            </Text>
          </View>
          <MaterialIcons name={CHEVRON} size={22} color={theme.colors.brandStrong} />
        </View>
      )}
    </Pressable>
  );
}

function SheikhCard({
  theme,
  sheikh,
  statusLabel,
  onAsk,
}: {
  theme: Theme;
  sheikh: VerifiedSheikh;
  statusLabel: string;
  onAsk: () => void;
}) {
  const { t: tc } = useTranslation('common');
  const online = sheikh.accepting_questions;

  const chips: string[] = [];
  if (sheikh.madhhab) chips.push(sheikh.madhhab);
  if (sheikh.affiliation) chips.push(sheikh.affiliation);
  const topics = sheikh.topics ?? [];
  for (const topic of topics.slice(0, 3)) chips.push(topic);
  if (topics.length > 3) chips.push(`+${topics.length - 3}`);

  const detail = sheikh.qualifications ?? sheikh.bio ?? null;
  const languages = sheikh.languages ?? [];

  return (
    <Pressable disabled={!online} onPress={onAsk} accessibilityRole="button">
      {({ pressed }) => (
        <Card
          elevation={online ? 'low' : 'none'}
          style={{ opacity: online ? (pressed ? 0.92 : 1) : 0.55 }}
        >
          <View style={{ flexDirection: 'row', gap: theme.spacing.md }}>
            <PresenceAvatar name={sheikh.display_name} online={online} theme={theme} />

            <View style={{ flex: 1, gap: theme.spacing.xs }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                <Text variant="headingSm" numberOfLines={1} style={{ flexShrink: 1 }}>
                  {sheikh.display_name}
                </Text>
                <MaterialIcons name="verified" size={16} color={theme.colors.brand} />
                <View style={{ flex: 1 }} />
                {online ? (
                  <MaterialIcons name={CHEVRON} size={20} color={theme.colors.textMuted} />
                ) : null}
              </View>

              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <View
                  style={{
                    width: 7,
                    height: 7,
                    borderRadius: 4,
                    backgroundColor: online ? theme.colors.success : theme.colors.borderStrong,
                  }}
                />
                <Text
                  variant="caption"
                  style={{
                    color: online ? theme.colors.success : theme.colors.textMuted,
                    fontWeight: '600',
                  }}
                >
                  {statusLabel}
                </Text>
              </View>

              {detail ? (
                <Text variant="caption" numberOfLines={2}>
                  {detail}
                </Text>
              ) : null}

              {languages.length > 0 ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 2 }}>
                  <MaterialIcons name="translate" size={13} color={theme.colors.textMuted} />
                  <Text variant="caption" style={{ color: theme.colors.textMuted }}>
                    {languages.map((l) => tc(`language.${l}` as const)).join(' · ')}
                  </Text>
                </View>
              ) : null}

              {chips.length > 0 ? (
                <View
                  style={{
                    flexDirection: 'row',
                    flexWrap: 'wrap',
                    gap: 6,
                    marginTop: 2,
                  }}
                >
                  {chips.map((label, i) => (
                    <Chip key={`${label}-${i}`} label={label} theme={theme} />
                  ))}
                </View>
              ) : null}
            </View>
          </View>
        </Card>
      )}
    </Pressable>
  );
}

function PresenceAvatar({ name, online, theme }: { name: string; online: boolean; theme: Theme }) {
  return (
    <View>
      <View
        style={{
          width: 52,
          height: 52,
          borderRadius: 26,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: theme.colors.brandSoft,
        }}
      >
        <Text variant="headingSm" style={{ color: theme.colors.brandStrong }}>
          {initials(name)}
        </Text>
      </View>
      <View
        style={{
          position: 'absolute',
          bottom: -1,
          right: -1,
          width: 15,
          height: 15,
          borderRadius: 8,
          borderWidth: 2,
          borderColor: theme.colors.surface,
          backgroundColor: online ? theme.colors.success : theme.colors.borderStrong,
        }}
      />
    </View>
  );
}

function Chip({ label, theme }: { label: string; theme: Theme }) {
  return (
    <View
      style={{
        paddingHorizontal: theme.spacing.sm,
        paddingVertical: 3,
        borderRadius: theme.radii.pill,
        backgroundColor: theme.colors.surfaceMuted,
      }}
    >
      <Text variant="caption" style={{ color: theme.colors.textMuted }}>
        {label}
      </Text>
    </View>
  );
}

// Pill toggles to filter the directory by the language a scholar answers in.
// "All languages" first, then one pill per language actually present.
function LanguageFilter({
  theme,
  langs,
  value,
  onChange,
  allLabel,
  nameOf,
}: {
  theme: Theme;
  langs: AppLocale[];
  value: AppLocale | null;
  onChange: (l: AppLocale | null) => void;
  allLabel: string;
  nameOf: (l: AppLocale) => string;
}) {
  const options: { key: AppLocale | null; label: string }[] = [
    { key: null, label: allLabel },
    ...langs.map((l) => ({ key: l, label: nameOf(l) })),
  ];
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.xs }}>
      {options.map((o) => {
        const active = o.key === value;
        return (
          <Pressable
            key={o.key ?? 'all'}
            onPress={() => onChange(o.key)}
            accessibilityRole="button"
            style={{
              paddingHorizontal: theme.spacing.md,
              paddingVertical: 6,
              borderRadius: theme.radii.pill,
              backgroundColor: active ? theme.colors.brand : theme.colors.surfaceMuted,
            }}
          >
            <Text
              variant="caption"
              style={{
                color: active ? theme.colors.textOnBrand : theme.colors.textMuted,
                fontWeight: active ? '700' : undefined,
              }}
            >
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function SearchBar({
  theme,
  value,
  onChange,
  placeholder,
}: {
  theme: Theme;
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
}) {
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: theme.spacing.sm,
        paddingHorizontal: theme.spacing.md,
        borderWidth: 1,
        borderColor: theme.colors.border,
        borderRadius: theme.radii.md,
        backgroundColor: theme.colors.surface,
      }}
    >
      <MaterialIcons name="search" size={20} color={theme.colors.textMuted} />
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={theme.colors.textMuted}
        style={{
          flex: 1,
          paddingVertical: theme.spacing.sm,
          color: theme.colors.text,
        }}
      />
      {value.length > 0 ? (
        <Pressable onPress={() => onChange('')} hitSlop={8}>
          <MaterialIcons name="close" size={18} color={theme.colors.textMuted} />
        </Pressable>
      ) : null}
    </View>
  );
}

function EmptyState({
  theme,
  message,
  searching,
}: {
  theme: Theme;
  message: string;
  searching: boolean;
}) {
  return (
    <View
      style={{
        alignItems: 'center',
        gap: theme.spacing.md,
        paddingVertical: theme.spacing.xl,
      }}
    >
      <View
        style={{
          width: 64,
          height: 64,
          borderRadius: 32,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: theme.colors.surfaceMuted,
        }}
      >
        <MaterialIcons
          name={searching ? 'search-off' : 'person-search'}
          size={30}
          color={theme.colors.textMuted}
        />
      </View>
      <Text variant="bodyMuted" align="center">
        {message}
      </Text>
    </View>
  );
}
