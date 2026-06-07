import { Pressable, ScrollView, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';

import { Text } from '@tarjiha/ui';

import { pickI18n, type FeedCategory } from '@/lib/feed';

interface Props {
  categories: FeedCategory[];
  selected: string | null;
  onSelect: (categoryId: string | null) => void;
}

export function FeedCategoryFilter({ categories, selected, onSelect }: Props) {
  const { t, i18n } = useTranslation('feed');
  const { theme } = useUnistyles();

  const chips: { id: string | null; label: string }[] = [
    { id: null, label: t('categories.all') },
    ...categories.map((c) => ({ id: c.id, label: pickI18n(c.name, i18n.language) })),
  ];

  return (
    <View style={{ paddingBottom: 4 }}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 16, gap: 8, alignItems: 'center' }}
      >
        {chips.map((chip) => {
          const active = chip.id === selected;
          return (
            <Pressable
              key={chip.id ?? 'all'}
              onPress={() => onSelect(chip.id)}
              accessibilityRole="radio"
              accessibilityState={{ selected: active }}
              style={{
                paddingHorizontal: 16,
                paddingVertical: 8,
                borderRadius: 20,
                backgroundColor: active ? theme.colors.brand : 'transparent',
                borderWidth: 1,
                borderColor: active ? theme.colors.brand : theme.colors.border,
              }}
            >
              <Text
                variant="caption"
                style={{
                  color: active ? '#fff' : theme.colors.text,
                  fontWeight: active ? '600' : '400',
                  fontSize: 13,
                }}
              >
                {chip.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}
