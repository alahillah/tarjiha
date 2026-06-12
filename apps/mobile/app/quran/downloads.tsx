import { useEffect, useMemo, useState } from 'react';
import { Alert, FlatList, Pressable, View } from 'react-native';
import { Stack as NavStack } from 'expo-router';
import { MaterialIcons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';

import { Box, Card, Stack, Text } from '@tarjiha/ui';

import { formatBytes } from '@/components/quran/format';
import surahs from '@/data/surahs.json';
import { useNetworkStatus } from '@/hooks/use-network-status';
import { useQuranDownloads } from '@/hooks/use-quran-downloads';
import { useQuranManifest } from '@/hooks/use-quran-manifest';
import {
  downloadedContentVersion,
  enqueue,
  enqueueAllAudio,
  enqueueAllText,
  enqueueUpdateOfDownloaded,
  cancelPending,
  preflightAllAudio,
  removeAllContent,
  removeAudio,
  removeChapter,
  removeTranslation,
  storageUsage,
  type StorageUsage,
} from '@/lib/quran/download-manager';
import type { QuranManifest } from '@/lib/quran/types';

type Surah = (typeof surahs)[number];

export default function QuranDownloadsScreen() {
  const { t } = useTranslation('mosque');
  const { theme } = useUnistyles();
  const { manifest, isLoading } = useQuranManifest();
  const { state, statusOf } = useQuranDownloads();
  const { isOnline } = useNetworkStatus();
  const [usage, setUsage] = useState<StorageUsage | null>(null);
  const [staleVersion, setStaleVersion] = useState(false);

  useEffect(() => {
    setUsage(storageUsage());
  }, [state.completions]);

  useEffect(() => {
    if (!manifest) return;
    let cancelled = false;
    void downloadedContentVersion().then((v) => {
      if (!cancelled) setStaleVersion(!!v && v !== manifest.contentVersion);
    });
    return () => {
      cancelled = true;
    };
  }, [manifest, state.completions]);

  const totalTextBytes = useMemo(
    () => manifest?.chapters.reduce((sum, c) => sum + c.bytes, 0) ?? 0,
    [manifest],
  );

  const downloadedChapters = useMemo(
    () =>
      manifest
        ? manifest.chapters.filter((c) => statusOf({ kind: 'chapter', id: c.id }) === 'downloaded')
            .length
        : 0,
    [manifest, statusOf],
  );

  const confirmRemoveAll = () => {
    Alert.alert(t('quran.downloads.removeAll'), t('quran.downloads.removeAllConfirm'), [
      { text: t('quran.downloads.cancel'), style: 'cancel' },
      {
        text: t('quran.downloads.removeAll'),
        style: 'destructive',
        onPress: () => removeAllContent(),
      },
    ]);
  };

  const startAllAudio = (m: QuranManifest, reciter: string) => {
    const preflight = preflightAllAudio(m, reciter);
    if (!preflight.ok) {
      Alert.alert(t('quran.downloads.title'), t('quran.downloads.notEnoughSpace'));
      return;
    }
    enqueueAllAudio(m, reciter);
  };

  const header = (
    <Box paddingX="lg" paddingY="md" gap="md">
      {!manifest && !isLoading ? (
        <Card>
          <Stack gap="sm">
            <Text variant="body" style={{ fontWeight: '600' }}>
              {t('quran.downloads.requiresConnection')}
            </Text>
          </Stack>
        </Card>
      ) : null}

      {staleVersion && manifest ? (
        <Card>
          <Stack gap="sm">
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <MaterialIcons name="update" size={18} color={theme.colors.warning} />
              <Text variant="body" style={{ fontWeight: '600', flex: 1 }}>
                {t('quran.downloads.updateAvailable')}
              </Text>
            </View>
            <RowButton
              label={t('quran.downloads.updateNow')}
              icon="refresh"
              onPress={() => enqueueUpdateOfDownloaded(manifest)}
              disabled={!isOnline}
            />
          </Stack>
        </Card>
      ) : null}

      <Card>
        <Stack gap="sm">
          <Text variant="headingSm">{t('quran.downloads.storageUsed')}</Text>
          <UsageRow label={t('quran.downloads.textSection')} bytes={usage?.textBytes ?? 0} />
          <UsageRow
            label={t('quran.downloads.translationsSection')}
            bytes={usage?.translationBytes ?? 0}
          />
          <UsageRow label={t('quran.downloads.audioSection')} bytes={usage?.audioBytes ?? 0} />
          <Pressable
            onPress={confirmRemoveAll}
            accessibilityRole="button"
            style={({ pressed }) => ({
              flexDirection: 'row',
              alignItems: 'center',
              gap: 6,
              paddingTop: 6,
              opacity: pressed ? 0.6 : 1,
            })}
          >
            <MaterialIcons name="delete-outline" size={18} color={theme.colors.danger} />
            <Text variant="caption" style={{ color: theme.colors.danger, fontWeight: '700' }}>
              {t('quran.downloads.removeAll')}
            </Text>
          </Pressable>
        </Stack>
      </Card>

      {manifest ? (
        <Card>
          <Stack gap="sm">
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <View style={{ flex: 1 }}>
                <Text variant="headingSm">{t('quran.downloads.completeText')}</Text>
                <Text variant="caption" color="textMuted">
                  {t('quran.downloads.chaptersOf', {
                    downloaded: downloadedChapters,
                    total: manifest.chapters.length,
                  })}{' '}
                  · {formatBytes(totalTextBytes)}
                </Text>
              </View>
              {downloadedChapters < manifest.chapters.length ? (
                <RowButton
                  label={t('quran.downloads.downloadAll')}
                  icon="download"
                  onPress={() => enqueueAllText(manifest)}
                  disabled={!isOnline}
                />
              ) : (
                <MaterialIcons name="check-circle" size={22} color={theme.colors.brand} />
              )}
            </View>
            {state.pending.length > 0 || state.active ? (
              <QueueProgress />
            ) : null}
          </Stack>
        </Card>
      ) : null}

      {manifest && manifest.translations.length > 0 ? (
        <Card>
          <Stack gap="sm">
            <Text variant="headingSm">{t('quran.downloads.translationsSection')}</Text>
            {manifest.translations.map((tr) => {
              const status = statusOf({ kind: 'translation', key: tr.key });
              return (
                <View
                  key={tr.key}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}
                >
                  <View style={{ flex: 1 }}>
                    <Text variant="body">{tr.name}</Text>
                    <Text variant="caption" color="textMuted">
                      {formatBytes(tr.bytes)}
                    </Text>
                  </View>
                  <ItemAction
                    status={status}
                    onDownload={() => enqueue({ kind: 'translation', key: tr.key })}
                    onRemove={() => removeTranslation(tr.key)}
                    disabled={!isOnline}
                  />
                </View>
              );
            })}
          </Stack>
        </Card>
      ) : null}

      {manifest && manifest.reciters.length > 0 ? (
        <Card>
          <Stack gap="sm">
            <Text variant="headingSm">{t('quran.downloads.audioSection')}</Text>
            {manifest.reciters.map((r) => {
              const totalAudio = r.surahs.reduce((sum, s) => sum + s.bytes, 0);
              const downloadedCount = r.surahs.filter(
                (s) => statusOf({ kind: 'audio', reciter: r.key, surah: s.id }) === 'downloaded',
              ).length;
              return (
                <View key={r.key} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <View style={{ flex: 1 }}>
                    <Text variant="body">{t(`quran.audio.${r.key}`, { defaultValue: r.name })}</Text>
                    <Text variant="caption" color="textMuted">
                      {t('quran.downloads.chaptersOf', {
                        downloaded: downloadedCount,
                        total: r.surahs.length,
                      })}{' '}
                      · {formatBytes(totalAudio)}
                    </Text>
                  </View>
                  {downloadedCount < r.surahs.length ? (
                    <RowButton
                      label={t('quran.downloads.downloadAll')}
                      icon="download"
                      onPress={() => startAllAudio(manifest, r.key)}
                      disabled={!isOnline}
                    />
                  ) : null}
                  {downloadedCount > 0 ? (
                    <Pressable
                      onPress={() => removeAudio(r.key)}
                      accessibilityRole="button"
                      accessibilityLabel={t('quran.downloads.remove')}
                      hitSlop={8}
                      style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
                    >
                      <MaterialIcons
                        name="delete-outline"
                        size={20}
                        color={theme.colors.danger}
                      />
                    </Pressable>
                  ) : null}
                </View>
              );
            })}
          </Stack>
        </Card>
      ) : null}

      <Text variant="headingSm" style={{ paddingTop: 4 }}>
        {t('quran.tabs.surahs')}
      </Text>
    </Box>
  );

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <NavStack.Screen options={{ title: t('quran.downloads.title'), headerShown: true }} />
      <FlatList
        data={surahs as Surah[]}
        keyExtractor={(s) => String(s.id)}
        ListHeaderComponent={header}
        contentContainerStyle={{ paddingBottom: 32 }}
        ItemSeparatorComponent={() => (
          <View style={{ height: 1, backgroundColor: theme.colors.border, marginHorizontal: 16 }} />
        )}
        renderItem={({ item }) => {
          const manifestChapter = manifest?.chapters.find((c) => c.id === item.id);
          const status =
            item.id === 1 ? 'downloaded' : statusOf({ kind: 'chapter', id: item.id });
          return (
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12,
                paddingVertical: 10,
                paddingHorizontal: 16,
              }}
            >
              <View
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 8,
                  backgroundColor: theme.colors.brandSoft,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Text variant="caption" color="brand" style={{ fontWeight: '700' }}>
                  {item.id}
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text variant="body">{item.nameTransliteration}</Text>
                <Text variant="caption" color="textMuted">
                  {manifestChapter ? formatBytes(manifestChapter.bytes) : '—'}
                </Text>
              </View>
              {item.id === 1 ? (
                <MaterialIcons name="check-circle" size={20} color={theme.colors.brand} />
              ) : (
                <ItemAction
                  status={status}
                  onDownload={() => enqueue({ kind: 'chapter', id: item.id })}
                  onRemove={() => removeChapter(item.id)}
                  disabled={!isOnline || !manifest}
                />
              )}
            </View>
          );
        }}
      />
    </View>
  );
}

function UsageRow({ label, bytes }: { label: string; bytes: number }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
      <Text variant="caption" color="textMuted">
        {label}
      </Text>
      <Text variant="caption" style={{ fontWeight: '600' }}>
        {formatBytes(bytes)}
      </Text>
    </View>
  );
}

function QueueProgress() {
  const { t } = useTranslation('mosque');
  const { theme } = useUnistyles();
  const { state } = useQuranDownloads();
  const fraction =
    state.active && state.active.totalBytes > 0
      ? Math.min(1, state.active.receivedBytes / state.active.totalBytes)
      : 0;
  return (
    <View style={{ gap: 6 }}>
      <View
        style={{
          height: 6,
          borderRadius: 3,
          backgroundColor: theme.colors.border,
          overflow: 'hidden',
        }}
      >
        <View
          style={{
            width: `${Math.round(fraction * 100)}%`,
            height: 6,
            backgroundColor: theme.colors.brand,
          }}
        />
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Text variant="caption" color="textMuted">
          {t('quran.downloads.queued', { count: state.pending.length })}
        </Text>
        <Pressable
          onPress={() => cancelPending()}
          accessibilityRole="button"
          hitSlop={8}
          style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
        >
          <Text variant="caption" style={{ color: theme.colors.danger, fontWeight: '700' }}>
            {t('quran.downloads.cancel')}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

function RowButton({
  label,
  icon,
  onPress,
  disabled,
}: {
  label: string;
  icon: keyof typeof MaterialIcons.glyphMap;
  onPress: () => void;
  disabled?: boolean;
}) {
  const { theme } = useUnistyles();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        paddingHorizontal: 12,
        paddingVertical: 7,
        borderRadius: 16,
        backgroundColor: disabled ? theme.colors.surfaceMuted : theme.colors.brandSoft,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <MaterialIcons
        name={icon}
        size={15}
        color={disabled ? theme.colors.textMuted : theme.colors.brand}
      />
      <Text
        variant="caption"
        style={{
          fontWeight: '700',
          color: disabled ? theme.colors.textMuted : theme.colors.brand,
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}

function ItemAction({
  status,
  onDownload,
  onRemove,
  disabled,
}: {
  status: 'downloaded' | 'downloading' | 'queued' | 'error' | 'none';
  onDownload: () => void;
  onRemove: () => void;
  disabled?: boolean;
}) {
  const { t } = useTranslation('mosque');
  const { theme } = useUnistyles();
  if (status === 'downloaded') {
    return (
      <Pressable
        onPress={onRemove}
        accessibilityRole="button"
        accessibilityLabel={t('quran.downloads.remove')}
        hitSlop={8}
        style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
      >
        <MaterialIcons name="delete-outline" size={20} color={theme.colors.danger} />
      </Pressable>
    );
  }
  if (status === 'downloading' || status === 'queued') {
    return <MaterialIcons name="hourglass-top" size={20} color={theme.colors.brand} />;
  }
  return (
    <Pressable
      onPress={onDownload}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={t('quran.downloads.download')}
      hitSlop={8}
      style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
    >
      <MaterialIcons
        name={status === 'error' ? 'refresh' : 'download-for-offline'}
        size={20}
        color={disabled ? theme.colors.textMuted : theme.colors.brand}
      />
    </Pressable>
  );
}
