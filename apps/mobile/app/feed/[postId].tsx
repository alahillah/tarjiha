import { useCallback, useState } from 'react';
import { Alert, ScrollView, TextInput, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';

import { Box, Button, Stack, Text } from '@tarjiha/ui';

import { useAuth } from '@/hooks/use-auth';
import { useFeedPostDetail, useSheikhProfile } from '@/hooks/use-feed';
import { FeedAnswerView } from '@/components/feed/FeedAnswerView';
import { FeedCommentList } from '@/components/feed/FeedCommentList';
import { AudioRecorder } from '@/components/feed/AudioRecorder';
import { PostStatusBadge } from '@/components/feed/PostStatusBadge';
import {
  pickI18n,
  timeAgo,
  submitFeedAnswer,
  togglePostVisibility,
  uploadFeedAudio,
} from '@/lib/feed';

export default function PostDetailScreen() {
  const { postId } = useLocalSearchParams<{ postId: string }>();
  const { t, i18n } = useTranslation('feed');
  const { theme } = useUnistyles();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { post, comments, isLoading, refresh } = useFeedPostDetail(postId);
  const { isSheikh } = useSheikhProfile();

  const [answerText, setAnswerText] = useState('');
  const [audioUri, setAudioUri] = useState<string | null>(null);
  const [submittingAnswer, setSubmittingAnswer] = useState(false);

  const isAuthor = post?.user_id === user?.id;
  const isAssignedSheikh = post?.assigned_sheikh_id === user?.id;
  const canAnswer =
    post?.status === 'pending_sheikh' &&
    (isAssignedSheikh || (post.assigned_sheikh_id === null && isSheikh));
  const hasAnswer = !!post?.answer_id;
  const showComments = post?.status === 'published' && post.is_public;

  const handleSubmitAnswer = useCallback(async () => {
    if (!post || (!answerText.trim() && !audioUri)) return;
    setSubmittingAnswer(true);
    try {
      let audioPath: string | null = null;
      if (audioUri && user) {
        audioPath = await uploadFeedAudio(user.id, post.id, audioUri);
      }
      await submitFeedAnswer(post.id, answerText.trim() || null, audioPath);
      setAnswerText('');
      setAudioUri(null);
      refresh();
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : String(err));
    } finally {
      setSubmittingAnswer(false);
    }
  }, [post, answerText, audioUri, user, refresh]);

  const handleToggleVisibility = useCallback(async () => {
    if (!post) return;
    try {
      await togglePostVisibility(post.id, !post.is_public);
      refresh();
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : String(err));
    }
  }, [post, refresh]);

  if (isLoading || !post) {
    return (
      <View style={{ flex: 1, backgroundColor: theme.colors.background, justifyContent: 'center', alignItems: 'center' }}>
        <Text variant="bodyMuted">{t('loading')}</Text>
      </View>
    );
  }

  const title = pickI18n(post.title, i18n.language);
  const body = pickI18n(post.body, i18n.language);
  const category = pickI18n(post.category_name, i18n.language);
  const ago = timeAgo(post.created_at);

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: theme.colors.background }}
      contentContainerStyle={{ paddingBottom: insets.bottom + 32 }}
      keyboardShouldPersistTaps="handled"
    >
      <Box paddingX="xl" paddingY="lg" gap="lg">
        {/* Question header */}
        <Stack gap="sm">
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            {category ? (
              <View style={{ paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6, backgroundColor: theme.colors.brandSoft }}>
                <Text variant="caption" color="brand" style={{ fontSize: 11 }}>{category}</Text>
              </View>
            ) : null}
            <PostStatusBadge status={post.status} />
          </View>

          <Text variant="displayMd">{title}</Text>

          {body ? <Text variant="body">{body}</Text> : null}

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Text variant="caption" color="textMuted">
              {t('detail.askedBy', { name: post.author_name })}
            </Text>
            <Text variant="caption" color="textMuted">
              {t(ago.key, ago.vars)}
            </Text>
          </View>

          {/* Visibility toggle for author */}
          {isAuthor && hasAnswer ? (
            <Button
              label={post.is_public ? t('detail.makePrivate') : t('detail.makePublic')}
              onPress={handleToggleVisibility}
              variant="secondary"
            />
          ) : null}
        </Stack>

        {/* Answer section */}
        {hasAnswer ? (
          <Stack gap="sm">
            <Text variant="headingSm">{t('detail.answer')}</Text>
            <FeedAnswerView post={post} />
          </Stack>
        ) : canAnswer ? (
          /* Sheikh answer form */
          <Stack gap="md">
            <Text variant="headingSm">{t('sheikh.answerQuestion')}</Text>

            <TextInput
              value={answerText}
              onChangeText={setAnswerText}
              placeholder={t('sheikh.typeAnswer')}
              placeholderTextColor={theme.colors.textMuted}
              multiline
              maxLength={5000}
              style={{
                backgroundColor: theme.colors.surface,
                borderColor: theme.colors.border,
                borderWidth: 1,
                borderRadius: 12,
                color: theme.colors.text,
                padding: 14,
                fontSize: 15,
                minHeight: 120,
                textAlignVertical: 'top',
              }}
            />

            <AudioRecorder onRecorded={setAudioUri} />

            {audioUri ? (
              <Text variant="caption" color="brand" style={{ fontWeight: '600' }}>
                Audio recorded
              </Text>
            ) : null}

            <Button
              label={submittingAnswer ? t('sheikh.submittingAnswer') : t('sheikh.submitAnswer')}
              onPress={handleSubmitAnswer}
              disabled={submittingAnswer || (!answerText.trim() && !audioUri)}
            />
          </Stack>
        ) : !hasAnswer ? (
          <Stack gap="sm">
            <Text variant="headingSm">{t('detail.answer')}</Text>
            <Text variant="bodyMuted">{t('detail.noAnswer')}</Text>
          </Stack>
        ) : null}

        {/* Comments section */}
        {showComments ? (
          <FeedCommentList
            postId={post.id}
            comments={comments}
            onRefresh={refresh}
          />
        ) : null}
      </Box>
    </ScrollView>
  );
}
