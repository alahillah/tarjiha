import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  type LayoutChangeEvent,
  Platform,
  Pressable,
  ScrollView,
  Share,
  View,
} from 'react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useHeaderHeight } from '@react-navigation/elements';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';
import { MaterialIcons } from '@expo/vector-icons';

import { Button, Stack as VStack, Text } from '@tarjiha/ui';

import { useAuth } from '@/hooks/use-auth';
import { useFeedPostDetail, useSheikhProfile } from '@/hooks/use-feed';
import { Avatar } from '@/components/ui/Avatar';
import { Skeleton } from '@/components/ui/Skeleton';
import { FeedEmptyState } from '@/components/feed/FeedEmptyState';
import { FeedAnswerView } from '@/components/feed/FeedAnswerView';
import { ThreadTree } from '@/components/feed/ThreadTree';
import { AttachmentGrid } from '@/components/feed/AttachmentGrid';
import { MediaViewer } from '@/components/feed/MediaViewer';
import { ReportSheet } from '@/components/feed/ReportSheet';
import { SheikhAnswerComposer } from '@/components/feed/SheikhAnswerComposer';
import { PostStatusBadge } from '@/components/feed/PostStatusBadge';
import {
  pickI18n,
  timeAgo,
  togglePostVisibility,
  type FeedAttachment,
  type FeedContentType,
} from '@/lib/feed';

export default function PostDetailScreen() {
  const { postId, anchor } = useLocalSearchParams<{ postId: string; anchor?: string }>();
  const { t, i18n } = useTranslation('feed');
  const { t: tCommon } = useTranslation('common');
  const { theme } = useUnistyles();
  const insets = useSafeAreaInsets();
  const headerHeight = useHeaderHeight();
  const { user } = useAuth();
  const { post, thread, isLoading, errored, refresh, retry } = useFeedPostDetail(postId);
  const { isSheikh } = useSheikhProfile();

  // Discussion is collapsed by default so the scholar's answer stays the focus.
  // A search deep-link (anchor) or posting a top-level reply expands it.
  const [discussionExpanded, setDiscussionExpanded] = useState(false);
  const [replyingTo, setReplyingTo] = useState<string | null>(null);
  const [viewerMedia, setViewerMedia] = useState<FeedAttachment | null>(null);
  const [reportTarget, setReportTarget] = useState<{ type: FeedContentType; id: string } | null>(
    null,
  );

  // Deep-link (search result / notification tap): scroll to the anchored comment
  // and flash a highlight. We add the tree's offset within the scroll content to
  // the anchored row's offset within the tree, then scroll once both are known.
  const [highlightId, setHighlightId] = useState<string | null>(null);
  const scrollRef = useRef<ScrollView>(null);
  const treeOffsetRef = useRef(0);
  const treeLaidOutRef = useRef(false);
  const anchorRowYRef = useRef<number | null>(null);
  const didScrollRef = useRef(false);

  const tryScrollToAnchor = useCallback(() => {
    if (didScrollRef.current || !treeLaidOutRef.current || anchorRowYRef.current == null) return;
    didScrollRef.current = true;
    const y = Math.max(0, treeOffsetRef.current + anchorRowYRef.current - 90);
    requestAnimationFrame(() => scrollRef.current?.scrollTo({ y, animated: true }));
  }, []);

  const onTreeLayout = useCallback(
    (e: LayoutChangeEvent) => {
      treeOffsetRef.current = e.nativeEvent.layout.y;
      treeLaidOutRef.current = true;
      tryScrollToAnchor();
    },
    [tryScrollToAnchor],
  );

  const onAnchorRowLayout = useCallback(
    (y: number) => {
      anchorRowYRef.current = y;
      tryScrollToAnchor();
    },
    [tryScrollToAnchor],
  );

  useEffect(() => {
    if (!anchor) return;
    setDiscussionExpanded(true);
    setHighlightId(anchor);
    didScrollRef.current = false;
    anchorRowYRef.current = null;
    const handle = setTimeout(() => setHighlightId(null), 2800);
    return () => clearTimeout(handle);
  }, [anchor]);

  const isAuthor = post?.user_id === user?.id;
  const isAssignedSheikh = post?.assigned_sheikh_id === user?.id;
  const canAnswer =
    post?.status === 'pending_sheikh' &&
    (isAssignedSheikh || (post.assigned_sheikh_id === null && isSheikh));
  // A moderation-removed answer reopens the question (status reverts to
  // pending) — treat it as unanswered so the sheikh gets the composer back.
  const hasAnswer =
    !!post?.answer_id && !(post.answer_is_deleted && post.status === 'pending_sheikh');
  const showComments = post?.status === 'published' && post.is_public;

  const title = post ? pickI18n(post.title, i18n.language) : '';

  const onShare = useCallback(async () => {
    if (!title) return;
    try {
      await Share.share({ message: title, title: t('card.shareSubject') });
    } catch {
      /* dismissed */
    }
  }, [title, t]);

  const handleToggleVisibility = useCallback(async () => {
    if (!post) return;
    try {
      await togglePostVisibility(post.id, !post.is_public);
      refresh();
    } catch (err) {
      Alert.alert(t('post.error'), err instanceof Error ? err.message : String(err));
    }
  }, [post, refresh, t]);

  if (isLoading) {
    return (
      <View style={{ flex: 1, backgroundColor: theme.colors.background, padding: 24, gap: 16 }}>
        <Skeleton width={120} height={22} radius={12} />
        <Skeleton width="90%" height={26} />
        <Skeleton width="60%" height={26} />
        <Skeleton width="100%" height={80} radius={12} />
        <Skeleton width="100%" height={140} radius={16} />
      </View>
    );
  }

  // Deleted, made private, or an unreachable deep link — not an eternal skeleton.
  if (!post) {
    return (
      <View style={{ flex: 1, backgroundColor: theme.colors.background, justifyContent: 'center' }}>
        <FeedEmptyState
          icon="search-off"
          title={t('detail.notFoundTitle')}
          subtitle={t('detail.notFoundSubtitle')}
          ctaLabel={errored ? tCommon('actions.retry') : undefined}
          onPressCta={errored ? retry : undefined}
        />
      </View>
    );
  }

  const body = pickI18n(post.body, i18n.language);
  const category = pickI18n(post.category_name, i18n.language);
  const ago = timeAgo(post.created_at);

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: theme.colors.background }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={headerHeight}
    >
      <Stack.Screen
        options={{
          title: t('detail.question'),
          headerRight: () => (
            <Pressable
              onPress={onShare}
              hitSlop={12}
              accessibilityRole="button"
              accessibilityLabel={t('card.share')}
            >
              <MaterialIcons name="share" size={22} color={theme.colors.text} />
            </Pressable>
          ),
        }}
      />

      <ScrollView
        ref={scrollRef}
        style={{ flex: 1 }}
        contentContainerStyle={{
          padding: 20,
          gap: 20,
          paddingBottom: insets.bottom + 32,
        }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Question */}
        <VStack gap="md">
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            {category ? (
              <View
                style={{
                  paddingHorizontal: 10,
                  paddingVertical: 4,
                  borderRadius: theme.radii.pill,
                  backgroundColor: theme.colors.brandSoft,
                }}
              >
                <Text variant="caption" color="brand" style={{ fontSize: 11, fontWeight: '700' }}>
                  {category}
                </Text>
              </View>
            ) : null}
            <PostStatusBadge status={post.status} size="sm" />
          </View>

          <Text variant="headingLg">{title}</Text>

          {body ? (
            <Text variant="body" style={{ lineHeight: 24 }}>
              {body}
            </Text>
          ) : null}

          {post.post_attachments?.length ? (
            <AttachmentGrid attachments={post.post_attachments} onOpen={setViewerMedia} />
          ) : null}

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Avatar name={post.author_name} size={28} />
            <Text variant="caption" color="textMuted">
              {t('detail.askedBy', { name: post.author_name })} · {t(ago.key, ago.vars)}
            </Text>
          </View>

          {isAuthor && hasAnswer ? (
            <Button
              label={post.is_public ? t('detail.makePrivate') : t('detail.makePublic')}
              onPress={handleToggleVisibility}
              variant="secondary"
              size="sm"
              leftIcon={
                <MaterialIcons
                  name={post.is_public ? 'lock-outline' : 'public'}
                  size={16}
                  color={theme.colors.text}
                />
              }
            />
          ) : null}
        </VStack>

        {/* Answer */}
        {hasAnswer ? (
          <VStack gap="sm">
            <Text variant="headingSm">{t('detail.answer')}</Text>
            <FeedAnswerView
              post={post}
              onOpenMedia={setViewerMedia}
              onReport={() => {
                if (post.answer_id) setReportTarget({ type: 'answer', id: post.answer_id });
              }}
            />
          </VStack>
        ) : canAnswer && user ? (
          <SheikhAnswerComposer postId={post.id} userId={user.id} onSubmitted={refresh} />
        ) : (
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 10,
              padding: 16,
              borderRadius: theme.radii.lg,
              backgroundColor: theme.colors.surfaceMuted,
            }}
          >
            <MaterialIcons name="hourglass-empty" size={20} color={theme.colors.textMuted} />
            <Text variant="bodyMuted" style={{ flex: 1 }}>
              {t('detail.noAnswer')}
            </Text>
          </View>
        )}

        {/* Discussion tree */}
        {showComments ? (
          <View onLayout={onTreeLayout}>
            <ThreadTree
              postId={post.id}
              thread={thread}
              currentUserId={user?.id}
              expanded={discussionExpanded}
              onExpandedChange={setDiscussionExpanded}
              replyingTo={replyingTo}
              onReplyingToChange={setReplyingTo}
              onChanged={refresh}
              onReport={(n) => setReportTarget({ type: 'comment', id: n.id })}
              onOpenMedia={setViewerMedia}
              anchorId={anchor ?? null}
              highlightId={highlightId}
              onAnchorLayout={onAnchorRowLayout}
            />
          </View>
        ) : null}
      </ScrollView>

      <MediaViewer attachment={viewerMedia} onClose={() => setViewerMedia(null)} />
      <ReportSheet
        target={reportTarget}
        onClose={() => setReportTarget(null)}
        onReported={() => Alert.alert(t('report.sentTitle'), t('report.sent'))}
      />
    </KeyboardAvoidingView>
  );
}
