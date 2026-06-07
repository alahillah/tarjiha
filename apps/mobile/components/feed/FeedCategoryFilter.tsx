import { Pressable, ScrollView } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';

import { Text } from '@tarjiha/ui';

import { pickI18n, type FeedCategory } from '@/lib/feed';

interface Props {
  categories: FeedCategory[];
  selected: string | null;
  onSelect: (categoryId: string | null) => void;
}

/**
 * Horizontal category rail. Active chip is a solid brand pill; inactive chips
 * are quiet surface pills with a hairline border, so the selection reads at a
 * glance without shouting.
 */
export function FeedCategoryFilter({ categories, selected, onSelect }: Props) {
  const { t, i18n } = useTranslation('feed');
  const { theme } = useUnistyles();

  const chips: { id: string | null; label: string }[] = [
    { id: null, label: t('categories.all') },
    ...categories.map((c) => ({ id: c.id, label: pickI18n(c.name, i18n.language) })),
  ];

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ paddingHorizontal: 16, gap: 8, paddingVertical: 4 }}
    >
      {chips.map((chip) => {
        const active = chip.id === selected;
        return (
          <Pressable
            key={chip.id ?? 'all'}
            onPress={() => onSelect(chip.id)}
            accessibilityRole="radio"
            accessibilityState={{ selected: active }}
            style={({ pressed }) => ({
              paddingHorizontal: 16,
              paddingVertical: 8,
              borderRadius: theme.radii.pill,
              backgroundColor: active ? theme.colors.brand : theme.colors.surface,
              borderWidth: 1,
              borderColor: active ? theme.colors.brand : theme.colors.border,
              opacity: pressed ? 0.85 : 1,
            })}
          >
            <Text
              variant="caption"
              style={{
                color: active ? theme.colors.textOnBrand : theme.colors.text,
                fontWeight: active ? '700' : '500',
                fontSize: 13,
              }}
            >
              {chip.label}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}
