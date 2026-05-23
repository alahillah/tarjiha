import { useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { Stack as NavStack } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';
import { MaterialIcons } from '@expo/vector-icons';

import { Box, Card, Stack, Text } from '@tarjiha/ui';

import adhkar from '@/data/adhkar.json';

type CategoryKey = 'morning' | 'evening' | 'afterSalah' | 'common';

interface Entry {
  id: string;
  arabic: string;
  transliteration: string;
  translation: string;
  reference: string;
  count: number;
}

const CATEGORIES: { key: CategoryKey; icon: keyof typeof MaterialIcons.glyphMap }[] = [
  { key: 'morning', icon: 'wb-sunny' },
  { key: 'evening', icon: 'nights-stay' },
  { key: 'afterSalah', icon: 'mosque' },
  { key: 'common', icon: 'favorite-border' },
];

export default function AdhkarScreen() {
  const { t } = useTranslation('mosque');
  const { theme } = useUnistyles();
  const [active, setActive] = useState<CategoryKey>('morning');
  const [counts, setCounts] = useState<Record<string, number>>({});

  const entries = useMemo<Entry[]>(() => {
    return (adhkar as Record<CategoryKey, Entry[]>)[active] ?? [];
  }, [active]);

  const bump = (id: string, target: number) => {
    setCounts((prev) => {
      const next = (prev[id] ?? 0) + 1;
      return { ...prev, [id]: next > target ? 0 : next };
    });
  };

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <NavStack.Screen options={{ title: t('home.quickActions.adhkar'), headerShown: true }} />

      <View
        style={{
          flexDirection: 'row',
          paddingHorizontal: 16,
          paddingVertical: 12,
          gap: 8,
          borderBottomWidth: 1,
          borderBottomColor: theme.colors.border,
          backgroundColor: theme.colors.surface,
        }}
      >
        {CATEGORIES.map((c) => {
          const isActive = c.key === active;
          return (
            <Pressable
              key={c.key}
              onPress={() => setActive(c.key)}
              style={({ pressed }) => ({
                flex: 1,
                paddingVertical: 8,
                paddingHorizontal: 6,
                borderRadius: 10,
                backgroundColor: isActive ? theme.colors.brand : theme.colors.surfaceMuted,
                alignItems: 'center',
                gap: 4,
                opacity: pressed ? 0.7 : 1,
              })}
            >
              <MaterialIcons
                name={c.icon}
                size={18}
                color={isActive ? theme.colors.textOnBrand : theme.colors.text}
              />
              <Text
                variant="caption"
                style={{
                  color: isActive ? theme.colors.textOnBrand : theme.colors.text,
                  fontWeight: '500',
                  textAlign: 'center',
                }}
              >
                {t(`adhkar.tabs.${c.key}`)}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <ScrollView contentContainerStyle={{ paddingBottom: 32 }}>
        <Box paddingX="xl" paddingY="lg" gap="md">
          {entries.map((e) => {
            const tap = counts[e.id] ?? 0;
            const done = tap >= e.count;
            return (
              <Card key={e.id}>
                <Stack gap="md">
                  <Text
                    style={{
                      fontSize: 22,
                      lineHeight: 38,
                      color: theme.colors.text,
                      textAlign: 'right',
                      writingDirection: 'rtl',
                    }}
                  >
                    {e.arabic}
                  </Text>
                  <Text variant="caption" color="textMuted" style={{ fontStyle: 'italic' }}>
                    {e.transliteration}
                  </Text>
                  <Text variant="body">{e.translation}</Text>
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 8,
                    }}
                  >
                    <Text variant="caption" color="brand">
                      {e.reference}
                    </Text>
                    <Pressable
                      onPress={() => bump(e.id, e.count)}
                      accessibilityRole="button"
                      style={({ pressed }) => ({
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 6,
                        paddingVertical: 8,
                        paddingHorizontal: 14,
                        borderRadius: 999,
                        backgroundColor: done ? theme.colors.brand : theme.colors.brandSoft,
                        opacity: pressed ? 0.7 : 1,
                      })}
                    >
                      <MaterialIcons
                        name={done ? 'check' : 'add'}
                        size={16}
                        color={done ? theme.colors.textOnBrand : theme.colors.brand}
                      />
                      <Text
                        variant="caption"
                        style={{
                          color: done ? theme.colors.textOnBrand : theme.colors.brand,
                          fontWeight: '600',
                        }}
                      >
                        {tap}/{e.count}
                      </Text>
                    </Pressable>
                  </View>
                </Stack>
              </Card>
            );
          })}
        </Box>
      </ScrollView>
    </View>
  );
}
