import { useCallback, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Switch,
  TextInput,
  View,
} from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useHeaderHeight } from '@react-navigation/elements';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';
import { MaterialIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';

import { Button, Stack as VStack, Text } from '@tarjiha/ui';

import { useAuth } from '@/hooks/use-auth';
import { useAvailableSheikhs, useFeedCategories } from '@/hooks/use-feed';
import { SheikhSelector } from '@/components/feed/SheikhSelector';
import { MediaPickerRow } from '@/components/feed/MediaPickerRow';
import {
  createFeedPost,
  pickI18n,
  type AvailableSheikh,
  type AppLocale,
  type FeedAttachmentInput,
} from '@/lib/feed';

const LANG_LABELS: Record<string, string> = {
  en: 'English',
  ar: 'العربية',
  ur: 'اردو',
};

export default function AskScreen() {
  const { t, i18n } = useTranslation('feed');
  const { theme } = useUnistyles();
  const insets = useSafeAreaInsets();
  const headerHeight = useHeaderHeight();
  const router = useRouter();

  const { sheikhs } = useAvailableSheikhs();
  const { categories } = useFeedCategories();
  const { user } = useAuth();

  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [selectedSheikh, setSelectedSheikh] = useState<AvailableSheikh | null | undefined>(
    undefined,
  );
  const [isPublic, setIsPublic] = useState(true);
  const [language, setLanguage] = useState<AppLocale>(
    (i18n.language?.slice(0, 2) as AppLocale) || 'en',
  );
  const [showSheikhPicker, setShowSheikhPicker] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [attachments, setAttachments] = useState<FeedAttachmentInput[]>([]);
  const [mediaUploading, setMediaUploading] = useState(false);

  const handleMedia = useCallback((atts: FeedAttachmentInput[], up: boolean) => {
    setAttachments(atts);
    setMediaUploading(up);
  }, []);

  const inputStyle = {
    backgroundColor: theme.colors.surface,
    borderColor: theme.colors.border,
    borderWidth: 1,
    borderRadius: theme.radii.md,
    color: theme.colors.text,
    padding: 14,
    fontSize: 16,
  } as const;

  const submit = useCallback(async () => {
    if (!title.trim()) {
      Alert.alert(t('post.error'), t('post.title'));
      return;
    }
    setSubmitting(true);
    try {
      await createFeedPost({
        title: { [language]: title.trim() },
        body: body.trim() ? { [language]: body.trim() } : {},
        categoryId,
        assignedSheikhId: selectedSheikh?.user_id ?? null,
        isPublic,
        language,
        attachments,
      });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      Alert.alert(t('post.success'));
      router.back();
    } catch (err) {
      Alert.alert(t('post.error'), err instanceof Error ? err.message : String(err));
    } finally {
      setSubmitting(false);
    }
  }, [title, body, categoryId, selectedSheikh, isPublic, language, attachments, t, router]);

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: theme.colors.background }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={headerHeight}
    >
      <Stack.Screen options={{ title: t('askQuestion') }} />

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: 20, gap: 20 }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Title */}
        <Field label={t('post.title')}>
          <TextInput
            value={title}
            onChangeText={setTitle}
            placeholder={t('post.titlePlaceholder')}
            placeholderTextColor={theme.colors.textMuted}
            style={[inputStyle, { fontWeight: '600' }]}
            maxLength={200}
          />
        </Field>

        {/* Body */}
        <Field label={t('post.body')}>
          <TextInput
            value={body}
            onChangeText={setBody}
            placeholder={t('post.bodyPlaceholder')}
            placeholderTextColor={theme.colors.textMuted}
            style={[inputStyle, { minHeight: 120, textAlignVertical: 'top' }]}
            multiline
            maxLength={2000}
          />
        </Field>

        {/* Media (optional) */}
        {user ? (
          <Field label={t('post.media')}>
            <MediaPickerRow userId={user.id} onChange={handleMedia} />
          </Field>
        ) : null}

        {/* Category */}
        <Field label={t('post.category')}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {categories.map((cat) => {
              const active = cat.id === categoryId;
              return (
                <Chip
                  key={cat.id}
                  label={pickI18n(cat.name, i18n.language)}
                  active={active}
                  onPress={() => setCategoryId(active ? null : cat.id)}
                />
              );
            })}
          </View>
        </Field>

        {/* Sheikh */}
        <Field label={t('post.sheikh')}>
          <Pressable
            onPress={() => setShowSheikhPicker(true)}
            accessibilityRole="button"
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: 14,
              borderRadius: theme.radii.md,
              backgroundColor: theme.colors.surface,
              borderWidth: 1,
              borderColor: theme.colors.border,
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
              <MaterialIcons name="person-search" size={20} color={theme.colors.textMuted} />
              <Text
                variant="body"
                numberOfLines={1}
                style={{
                  flex: 1,
                  color: selectedSheikh === undefined ? theme.colors.textMuted : theme.colors.text,
                }}
              >
                {selectedSheikh === undefined
                  ? t('post.selectSheikh')
                  : selectedSheikh === null
                    ? t('post.anySheikh')
                    : selectedSheikh.display_name}
              </Text>
            </View>
            <MaterialIcons name="expand-more" size={22} color={theme.colors.textMuted} />
          </Pressable>
        </Field>

        {/* Language */}
        <Field label={t('post.language')}>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {(['en', 'ar', 'ur'] as AppLocale[]).map((lang) => (
              <Chip
                key={lang}
                label={LANG_LABELS[lang]}
                active={lang === language}
                onPress={() => setLanguage(lang)}
              />
            ))}
          </View>
        </Field>

        {/* Privacy */}
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12,
            padding: 16,
            borderRadius: theme.radii.lg,
            backgroundColor: theme.colors.surface,
            borderWidth: 1,
            borderColor: theme.colors.border,
          }}
        >
          <MaterialIcons name="lock-outline" size={22} color={theme.colors.brand} />
          <View style={{ flex: 1 }}>
            <Text variant="body" style={{ fontWeight: '600' }}>
              {t('post.privacy')}
            </Text>
            <Text variant="caption" color="textMuted">
              {t('post.privacyHint')}
            </Text>
          </View>
          <Switch
            value={!isPublic}
            onValueChange={(v) => setIsPublic(!v)}
            trackColor={{ true: theme.colors.brand }}
          />
        </View>
      </ScrollView>

      {/* Sticky submit */}
      <View
        style={{
          paddingHorizontal: 20,
          paddingTop: 12,
          paddingBottom: insets.bottom + 12,
          borderTopWidth: 1,
          borderTopColor: theme.colors.border,
          backgroundColor: theme.colors.background,
        }}
      >
        <Button
          label={submitting ? t('post.submitting') : t('post.submit')}
          onPress={submit}
          disabled={submitting || !title.trim() || mediaUploading}
          loading={submitting}
          fullWidth
        />
      </View>

      <SheikhSelector
        visible={showSheikhPicker}
        sheikhs={sheikhs}
        onSelect={setSelectedSheikh}
        onClose={() => setShowSheikhPicker(false)}
      />
    </KeyboardAvoidingView>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <VStack gap="xs">
      <Text variant="label">{label}</Text>
      {children}
    </VStack>
  );
}

function Chip({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  const { theme } = useUnistyles();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected: active }}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 14,
        paddingVertical: 9,
        borderRadius: theme.radii.pill,
        backgroundColor: active ? theme.colors.brand : theme.colors.surface,
        borderWidth: 1,
        borderColor: active ? theme.colors.brand : theme.colors.border,
        opacity: pressed ? 0.85 : 1,
      })}
    >
      {active ? <MaterialIcons name="check" size={15} color={theme.colors.textOnBrand} /> : null}
      <Text
        variant="caption"
        style={{
          fontSize: 13,
          color: active ? theme.colors.textOnBrand : theme.colors.text,
          fontWeight: active ? '700' : '500',
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}
