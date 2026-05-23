import { useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { Stack as NavStack, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';
import { MaterialIcons } from '@expo/vector-icons';

import { Box, Card, Stack, Text } from '@tarjiha/ui';

import adhkar from '@/data/adhkar.json';

interface Entry {
  id: string;
  arabic: string;
  transliteration?: string;
  translation?: string;
  reference: string;
  count: number;
}

const VALID_KEYS = new Set([
  'morning',
  'evening',
  'afterSalah',
  'sleep',
  'waking',
  'wudu',
  'mosque',
  'food',
  'bathroom',
  'travel',
  'distress',
  'forgiveness',
  'common',
]);

export default function AdhkarCategoryScreen() {
  const { category } = useLocalSearchParams<{ category: string }>();
  const { t } = useTranslation('mosque');
  const { theme } = useUnistyles();

  const key = VALID_KEYS.has(category as string) ? (category as string) : 'morning';
  const entries = useMemo(
    () => ((adhkar as Record<string, Entry[]>)[key] ?? []) as Entry[],
    [key],
  );

  const [tally, setTally] = useState<Record<string, number>>({});

  const inc = (id: string, max: number) => {
    setTally((prev) => {
      const cur = prev[id] ?? 0;
      return { ...prev, [id]: cur >= max ? 0 : cur + 1 };
    });
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <NavStack.Screen options={{ title: t(`adhkar.tabs.${key}`), headerShown: true }} />
      <Box paddingX="xl" paddingY="lg" gap="md">
        {entries.map((entry) => {
          const count = tally[entry.id] ?? 0;
          const done = count >= entry.count;
          return (
            <Pressable
              key={entry.id}
              onPress={() => inc(entry.id, entry.count)}
              accessibilityRole="button"
            >
              <Card>
                <Stack gap="sm">
                  <Text
                    variant="body"
                    style={{
                      fontSize: 22,
                      lineHeight: 38,
                      textAlign: 'right',
                      writingDirection: 'rtl',
                      fontWeight: '500',
                    }}
                  >
                    {entry.arabic}
                  </Text>
                  {entry.transliteration ? (
                    <Text
                      variant="caption"
                      color="textMuted"
                      style={{ fontStyle: 'italic' }}
                    >
                      {entry.transliteration}
                    </Text>
                  ) : null}
                  {entry.translation ? (
                    <Text variant="body">{entry.translation}</Text>
                  ) : null}
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      paddingTop: 8,
                      borderTopWidth: 1,
                      borderTopColor: theme.colors.border,
                      gap: 8,
                    }}
                  >
                    <Text
                      variant="caption"
                      style={{ color: theme.colors.brand, flex: 1 }}
                    >
                      {t('adhkar.reference')}: {entry.reference}
                    </Text>
                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 6,
                        backgroundColor: done
                          ? theme.colors.brand
                          : theme.colors.brandSoft,
                        paddingHorizontal: 10,
                        paddingVertical: 6,
                        borderRadius: 999,
                      }}
                    >
                      {done ? (
                        <MaterialIcons
                          name="check"
                          size={14}
                          color={theme.colors.textOnBrand}
                        />
                      ) : null}
                      <Text
                        variant="caption"
                        style={{
                          color: done ? theme.colors.textOnBrand : theme.colors.brand,
                          fontWeight: '600',
                        }}
                      >
                        {count} / {entry.count}
                      </Text>
                    </View>
                  </View>
                </Stack>
              </Card>
            </Pressable>
          );
        })}
      </Box>
    </ScrollView>
  );
}
