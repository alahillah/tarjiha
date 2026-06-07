import { useCallback, useState } from 'react';
import { Alert, Pressable, ScrollView, Switch, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';
import { MaterialIcons } from '@expo/vector-icons';

import { Box, Button, Stack, Text } from '@tarjiha/ui';

import { useAvailableSheikhs, useFeedCategories } from '@/hooks/use-feed';
import { SheikhSelector } from '@/components/feed/SheikhSelector';
import {
  createFeedPost,
  pickI18n,
  type AvailableSheikh,
  type AppLocale,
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
  const router = useRouter();

  const { sheikhs } = useAvailableSheikhs();
  const { categories } = useFeedCategories();

  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [selectedSheikh, setSelectedSheikh] = useState<AvailableSheikh | null | undefined>(undefined);
  const [isPublic, setIsPublic] = useState(true);
  const [language, setLanguage] = useState<AppLocale>((i18n.language?.slice(0, 2) as AppLocale) || 'en');
  const [showSheikhPicker, setShowSheikhPicker] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const selectedCategory = categories.find((c) => c.id === categoryId);

  const inputStyle = {
    backgroundColor: theme.colors.surface,
    borderColor: theme.colors.border,
    borderWidth: 1,
    borderRadius: 12,
    color: theme.colors.text,
    padding: 14,
    fontSize: 15,
  };

  const submit = useCallback(async () => {
    if (!title.trim()) {
      Alert.alert(t('post.error'), t('post.title'));
      return;
    }
    setSubmitting(true);
    try {
      const titleI18n = { [language]: title.trim() };
      const bodyI18n = body.trim() ? { [language]: body.trim() } : {};
      await createFeedPost({
        title: titleI18n,
        body: bodyI18n,
        categoryId,
        assignedSheikhId: selectedSheikh?.user_id ?? null,
        isPublic,
        language,
      });
      Alert.alert(t('post.success'));
      router.back();
    } catch (err) {
      Alert.alert(t('post.error'), err instanceof Error ? err.message : String(err));
    } finally {
      setSubmitting(false);
    }
  }, [title, body, categoryId, selectedSheikh, isPublic, language, t, router]);

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: theme.colors.background }}
      contentContainerStyle={{ paddingBottom: insets.bottom + 32 }}
      keyboardShouldPersistTaps="handled"
    >
      <Box paddingX="xl" paddingY="lg" gap="lg">
        <Text variant="displayMd">{t('askQuestion')}</Text>

        <Stack gap="md">
          {/* Title */}
          <Stack gap="xs">
            <Text variant="label">{t('post.title')}</Text>
            <TextInput
              value={title}
              onChangeText={setTitle}
              placeholder={t('post.titlePlaceholder')}
              placeholderTextColor={theme.colors.textMuted}
              style={inputStyle}
              maxLength={200}
            />
          </Stack>

          {/* Body */}
          <Stack gap="xs">
            <Text variant="label">{t('post.body')}</Text>
            <TextInput
              value={body}
              onChangeText={setBody}
              placeholder={t('post.bodyPlaceholder')}
              placeholderTextColor={theme.colors.textMuted}
              style={[inputStyle, { minHeight: 120, textAlignVertical: 'top' }]}
              multiline
              maxLength={2000}
            />
          </Stack>

          {/* Category */}
          <Stack gap="xs">
            <Text variant="label">{t('post.category')}</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
              {categories.map((cat) => {
                const active = cat.id === categoryId;
                return (
                  <Pressable
                    key={cat.id}
                    onPress={() => setCategoryId(active ? null : cat.id)}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: active }}
                    style={{
                      paddingHorizontal: 14,
                      paddingVertical: 8,
                      borderRadius: 20,
                      backgroundColor: active ? theme.colors.brand : theme.colors.surface,
                      borderWidth: 1,
                      borderColor: active ? theme.colors.brand : theme.colors.border,
                    }}
                  >
                    <Text
                      variant="caption"
                      style={{ color: active ? '#fff' : theme.colors.text, fontWeight: active ? '600' : '400' }}
                    >
                      {pickI18n(cat.name, i18n.language)}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </Stack>

          {/* Sheikh selection */}
          <Stack gap="xs">
            <Text variant="label">{t('post.sheikh')}</Text>
            <Pressable
              onPress={() => setShowSheikhPicker(true)}
              accessibilityRole="button"
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: 14,
                borderRadius: 12,
                backgroundColor: theme.colors.surface,
                borderWidth: 1,
                borderColor: theme.colors.border,
              }}
            >
              <Text variant="body" style={{ color: selectedSheikh === undefined ? theme.colors.textMuted : theme.colors.text }}>
                {selectedSheikh === undefined
                  ? t('post.selectSheikh')
                  : selectedSheikh === null
                    ? t('post.anySheikh')
                    : selectedSheikh.display_name}
              </Text>
              <MaterialIcons name="expand-more" size={22} color={theme.colors.textMuted} />
            </Pressable>
          </Stack>

          {/* Language */}
          <Stack gap="xs">
            <Text variant="label">{t('post.language')}</Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {(['en', 'ar', 'ur'] as AppLocale[]).map((lang) => {
                const active = lang === language;
                return (
                  <Pressable
                    key={lang}
                    onPress={() => setLanguage(lang)}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: active }}
                    style={{
                      paddingHorizontal: 14,
                      paddingVertical: 8,
                      borderRadius: 20,
                      backgroundColor: active ? theme.colors.brand : theme.colors.surface,
                      borderWidth: 1,
                      borderColor: active ? theme.colors.brand : theme.colors.border,
                    }}
                  >
                    <Text variant="caption" style={{ color: active ? '#fff' : theme.colors.text, fontWeight: active ? '600' : '400' }}>
                      {LANG_LABELS[lang]}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </Stack>

          {/* Privacy toggle */}
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: 14,
              borderRadius: 12,
              backgroundColor: theme.colors.surface,
              borderWidth: 1,
              borderColor: theme.colors.border,
            }}
          >
            <Stack gap="xs" style={{ flex: 1 }}>
              <Text variant="body">{t('post.privacy')}</Text>
              <Text variant="caption" color="textMuted">{t('post.privacyHint')}</Text>
            </Stack>
            <Switch value={!isPublic} onValueChange={(v) => setIsPublic(!v)} />
          </View>

          <Button
            label={submitting ? t('post.submitting') : t('post.submit')}
            onPress={submit}
            disabled={submitting || !title.trim()}
          />
        </Stack>
      </Box>

      <SheikhSelector
        visible={showSheikhPicker}
        sheikhs={sheikhs}
        onSelect={(s) => setSelectedSheikh(s)}
        onClose={() => setShowSheikhPicker(false)}
      />
    </ScrollView>
  );
}
