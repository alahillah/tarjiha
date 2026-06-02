import { Stack as NavStack, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { QaThreadView } from '@/components/qa/ThreadView';

export default function QaThreadScreen() {
  const { threadId } = useLocalSearchParams<{ threadId: string }>();
  const { t } = useTranslation('qa');
  return (
    <>
      <NavStack.Screen
        options={{
          title: t('title'),
          headerShown: true,
          headerBackButtonDisplayMode: 'minimal',
        }}
      />
      {threadId ? <QaThreadView threadId={threadId} /> : null}
    </>
  );
}
