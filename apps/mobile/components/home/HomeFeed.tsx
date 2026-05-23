import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';
import { MaterialIcons } from '@expo/vector-icons';

import { Box, Card, Stack, Text } from '@tarjiha/ui';

import { useMyMosques } from '@/hooks/use-my-mosques';
import { listAnnouncements, subscribeToAnnouncements, type Announcement } from '@/lib/announcements';
import { listMosqueEvents, subscribeToEvents, type EventListItem } from '@/lib/events';
import { pickLocalizedName, type MyMosque } from '@/lib/mosques';

type AnnouncementWithMosque = Announcement & { mosqueId: string; mosqueName: string };
type EventWithMosque = EventListItem & { mosqueId: string; mosqueName: string };

const MAX_ANNOUNCEMENTS = 3;
const MAX_EVENTS = 3;

function pickI18n(json: unknown, locale: string): string {
  if (!json || typeof json !== 'object' || Array.isArray(json)) return '';
  const dict = json as Record<string, string>;
  return dict[locale] ?? dict.en ?? dict.ar ?? dict.ur ?? Object.values(dict)[0] ?? '';
}

function formatRelative(iso: string, locale: string, t: (k: string, o?: Record<string, unknown>) => string): string {
  const ms = Date.now() - new Date(iso).getTime();
  const min = Math.round(ms / 60000);
  if (min < 1) return t('home.feed.justNow');
  if (min < 60) return t('home.feed.minAgo', { m: min });
  const h = Math.round(min / 60);
  if (h < 24) return t('home.feed.hAgo', { h });
  const d = Math.round(h / 24);
  if (d < 7) return t('home.feed.dAgo', { d });
  return new Date(iso).toLocaleDateString(locale === 'ar' ? 'ar' : locale === 'ur' ? 'ur-PK' : 'en-GB');
}

function formatEventTime(iso: string, locale: string): string {
  const d = new Date(iso);
  const tag = locale === 'ar' ? 'ar' : locale === 'ur' ? 'ur-PK' : 'en-GB';
  return d.toLocaleString(tag, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function HomeFeed() {
  const { t, i18n } = useTranslation('mosque');
  const { theme } = useUnistyles();
  const router = useRouter();
  const { mosques, isLoading: mosquesLoading } = useMyMosques();

  const [announcements, setAnnouncements] = useState<AnnouncementWithMosque[]>([]);
  const [events, setEvents] = useState<EventWithMosque[]>([]);
  const [loading, setLoading] = useState(false);

  const showMosqueName = mosques.length > 1;

  const load = useCallback(async (list: MyMosque[]) => {
    if (list.length === 0) {
      setAnnouncements([]);
      setEvents([]);
      return;
    }
    setLoading(true);
    try {
      const results = await Promise.all(
        list.map(async (m) => {
          const mosqueName = pickLocalizedName(m.name, i18n.language) || '';
          const [a, e] = await Promise.all([
            listAnnouncements(m.id).catch(() => [] as Announcement[]),
            listMosqueEvents(m.id).catch(() => [] as EventListItem[]),
          ]);
          return {
            announcements: a.map((row) => ({ ...row, mosqueId: m.id, mosqueName })),
            events: e.map((row) => ({ ...row, mosqueId: m.id, mosqueName })),
          };
        }),
      );
      const mergedA = results
        .flatMap((r) => r.announcements)
        .sort((x, y) => {
          if (x.pinned !== y.pinned) return x.pinned ? -1 : 1;
          return new Date(y.publish_at).getTime() - new Date(x.publish_at).getTime();
        })
        .slice(0, MAX_ANNOUNCEMENTS);
      const now = Date.now();
      const mergedE = results
        .flatMap((r) => r.events)
        .filter((ev) => new Date(ev.start_at).getTime() >= now)
        .sort((x, y) => new Date(x.start_at).getTime() - new Date(y.start_at).getTime())
        .slice(0, MAX_EVENTS);
      setAnnouncements(mergedA);
      setEvents(mergedE);
    } finally {
      setLoading(false);
    }
  }, [i18n.language]);

  useEffect(() => {
    void load(mosques);
  }, [mosques, load]);

  // Realtime: subscribe to announcements + events for each joined mosque.
  // Debounce refresh so a burst of changes triggers a single fetch.
  const refreshTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (mosques.length === 0) return;
    const scheduleRefresh = () => {
      if (refreshTimer.current) clearTimeout(refreshTimer.current);
      refreshTimer.current = setTimeout(() => {
        void load(mosques);
      }, 400);
    };
    const unsubs = mosques.flatMap((m) => [
      subscribeToAnnouncements(m.id, scheduleRefresh),
      subscribeToEvents(m.id, scheduleRefresh),
    ]);
    return () => {
      if (refreshTimer.current) clearTimeout(refreshTimer.current);
      unsubs.forEach((u) => u());
    };
  }, [mosques, load]);

  const goAnnouncement = (a: AnnouncementWithMosque) => {
    router.push({ pathname: '/mosque/[id]/announcements', params: { id: a.mosqueId } });
  };
  const goEvent = (e: EventWithMosque) => {
    router.push({ pathname: '/mosque/[id]/events', params: { id: e.mosqueId } });
  };

  if (mosquesLoading || mosques.length === 0) return null;

  return (
    <Stack gap="lg">
      <Stack gap="sm">
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <MaterialIcons name="campaign" size={20} color={theme.colors.brand} />
          <Text variant="headingSm">{t('home.feed.announcements')}</Text>
        </View>
        {loading && announcements.length === 0 ? (
          <Card>
            <Text variant="bodyMuted">{t('home.feed.loading')}</Text>
          </Card>
        ) : announcements.length === 0 ? (
          <Card>
            <Text variant="bodyMuted">{t('home.feed.emptyAnnouncements')}</Text>
          </Card>
        ) : (
          announcements.map((a) => (
            <Pressable key={a.id} onPress={() => goAnnouncement(a)} accessibilityRole="button">
              <Card>
                <Stack gap="xs">
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    {a.pinned ? (
                      <MaterialIcons name="push-pin" size={14} color={theme.colors.brand} />
                    ) : null}
                    <Text variant="headingSm" style={{ flex: 1 }} numberOfLines={1}>
                      {pickI18n(a.title, i18n.language) || t('home.feed.untitled')}
                    </Text>
                    <Text variant="caption">{formatRelative(a.publish_at, i18n.language, t)}</Text>
                  </View>
                  {showMosqueName && a.mosqueName ? (
                    <Text variant="caption" color="brand">{a.mosqueName}</Text>
                  ) : null}
                  {a.body ? (
                    <Text variant="bodyMuted" numberOfLines={2}>
                      {pickI18n(a.body, i18n.language)}
                    </Text>
                  ) : null}
                </Stack>
              </Card>
            </Pressable>
          ))
        )}
      </Stack>

      <Stack gap="sm">
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <MaterialIcons name="event" size={20} color={theme.colors.brand} />
          <Text variant="headingSm">{t('home.feed.upcomingEvents')}</Text>
        </View>
        {loading && events.length === 0 ? (
          <Card>
            <Text variant="bodyMuted">{t('home.feed.loading')}</Text>
          </Card>
        ) : events.length === 0 ? (
          <Card>
            <Text variant="bodyMuted">{t('home.feed.emptyEvents')}</Text>
          </Card>
        ) : (
          events.map((e) => (
            <Pressable key={e.id} onPress={() => goEvent(e)} accessibilityRole="button">
              <Card>
                <Stack gap="xs">
                  <Text variant="headingSm" numberOfLines={1}>
                    {pickI18n(e.title, i18n.language) || t('home.feed.untitled')}
                  </Text>
                  {showMosqueName && e.mosqueName ? (
                    <Text variant="caption" color="brand">{e.mosqueName}</Text>
                  ) : null}
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <MaterialIcons name="schedule" size={14} color={theme.colors.textMuted} />
                    <Text variant="caption">{formatEventTime(e.start_at, i18n.language)}</Text>
                  </View>
                  {e.location ? (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <MaterialIcons name="place" size={14} color={theme.colors.textMuted} />
                      <Text variant="caption" numberOfLines={1}>{e.location}</Text>
                    </View>
                  ) : null}
                </Stack>
              </Card>
            </Pressable>
          ))
        )}
      </Stack>
    </Stack>
  );
}
