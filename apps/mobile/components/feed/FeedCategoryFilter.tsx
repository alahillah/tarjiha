import { ScrollView } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Chip } from '@/components/ui/Chip';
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
      {chips.map((chip) => (
        <Chip
          key={chip.id ?? 'all'}
          label={chip.label}
          active={chip.id === selected}
          onPress={() => onSelect(chip.id)}
        />
      ))}
    </ScrollView>
  );
}
