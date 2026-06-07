import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Image, Pressable, View } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';
import { MaterialIcons } from '@expo/vector-icons';

import { Text } from '@tarjiha/ui';

type SignResult = { url: string | null; error: Error | null };

export interface EvidenceListProps {
  /** Storage paths of the uploaded evidence files. */
  paths: string[];
  /** Resolve a storage path to a short-lived signed URL (private bucket). */
  sign: (path: string) => Promise<SignResult>;
}

const IMAGE_EXTS = new Set(['png', 'jpg', 'jpeg', 'webp', 'gif', 'heic', 'heif']);

function extOf(path: string): string {
  const clean = path.split('?')[0];
  const dot = clean.lastIndexOf('.');
  return dot >= 0 ? clean.slice(dot + 1).toLowerCase() : '';
}

function fileNameOf(path: string): string {
  const clean = path.split('?')[0];
  const slash = clean.lastIndexOf('/');
  return slash >= 0 ? clean.slice(slash + 1) : clean;
}

/**
 * Renders uploaded evidence (images + documents) inline so reviewers never
 * leave the app. Images show a tappable thumbnail; everything else (PDFs,
 * etc.) shows a row that opens the file in an in-app browser sheet via
 * expo-web-browser. Shared by the staff Claims and Sheikhs tabs.
 */
export function EvidenceList({ paths, sign }: EvidenceListProps) {
  if (!paths || paths.length === 0) return null;
  return (
    <View style={{ gap: 8 }}>
      {paths.map((p) => (
        <EvidenceItem key={p} path={p} sign={sign} />
      ))}
    </View>
  );
}

function EvidenceItem({
  path,
  sign,
}: {
  path: string;
  sign: (path: string) => Promise<SignResult>;
}) {
  const { t } = useTranslation('staff');
  const { theme } = useUnistyles();
  const isImage = IMAGE_EXTS.has(extOf(path));
  const [url, setUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(isImage);
  const [failed, setFailed] = useState(false);

  const unavailable = t('evidence.unavailable', {
    defaultValue: 'Could not open this file.',
  });

  // Pre-sign images so they render inline; documents sign lazily on open.
  useEffect(() => {
    if (!isImage) return;
    let cancelled = false;
    (async () => {
      const { url: signed, error } = await sign(path);
      if (cancelled) return;
      if (error || !signed) setFailed(true);
      else setUrl(signed);
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [path, isImage, sign]);

  const open = async () => {
    try {
      const signed = url ?? (await sign(path)).url;
      if (!signed) {
        Alert.alert(t('evidence.title', { defaultValue: 'Evidence' }), unavailable);
        return;
      }
      await WebBrowser.openBrowserAsync(signed);
    } catch (e) {
      Alert.alert(
        t('evidence.title', { defaultValue: 'Evidence' }),
        String((e as Error)?.message ?? e),
      );
    }
  };

  if (isImage) {
    return (
      <Pressable
        onPress={open}
        style={{
          borderRadius: theme.radii.md,
          borderWidth: 1,
          borderColor: theme.colors.border,
          overflow: 'hidden',
          backgroundColor: theme.colors.surfaceMuted,
        }}
      >
        {loading ? (
          <View style={{ height: 180, alignItems: 'center', justifyContent: 'center' }}>
            <ActivityIndicator color={theme.colors.brand} />
          </View>
        ) : failed || !url ? (
          <View
            style={{
              height: 72,
              flexDirection: 'row',
              gap: 8,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <MaterialIcons name="broken-image" size={20} color={theme.colors.textMuted} />
            <Text variant="bodyMuted">{unavailable}</Text>
          </View>
        ) : (
          <Image source={{ uri: url }} style={{ width: '100%', height: 220 }} resizeMode="cover" />
        )}
      </Pressable>
    );
  }

  // Non-image (PDF/doc): a tappable row that opens the in-app browser sheet.
  return (
    <Pressable
      onPress={open}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        padding: theme.spacing.md,
        borderRadius: theme.radii.md,
        borderWidth: 1,
        borderColor: theme.colors.border,
        backgroundColor: theme.colors.surface,
      }}
    >
      <MaterialIcons name="description" size={22} color={theme.colors.brand} />
      <View style={{ flex: 1 }}>
        <Text numberOfLines={1}>{fileNameOf(path)}</Text>
        <Text variant="bodyMuted">
          {t('evidence.openDocument', { defaultValue: 'Open document' })}
        </Text>
      </View>
      <MaterialIcons name="open-in-new" size={18} color={theme.colors.textMuted} />
    </Pressable>
  );
}
