import { Platform } from 'react-native';
import { File } from 'expo-file-system';

import { supabase } from './supabase';

/**
 * Read a local file URI into an upload-ready body. On native, React Native's
 * `fetch(uri).blob()` returns a 0-byte body for `file://` URIs (the blob body
 * never makes it into the storage upload), so we read the bytes into an
 * ArrayBuffer via expo-file-system. Web keeps the blob path. Mirrors the
 * evidence upload in app/sheikh/apply.tsx.
 */
async function readUploadBody(uri: string): Promise<Blob | ArrayBuffer> {
  return Platform.OS === 'web'
    ? await (await fetch(uri)).blob()
    : await new File(uri).arrayBuffer();
}

export type I18nText = { en?: string; ar?: string; ur?: string };

export type FeedPostStatus = 'pending_sheikh' | 'answered_private' | 'published';

export type TranscriptStatus = 'pending' | 'done' | 'failed';

export type AppLocale = 'en' | 'ar' | 'ur';

export type FeedAttachmentKind = 'image' | 'video';

/** A stored image/video, as returned embedded in thread/detail RPC payloads. */
export interface FeedAttachment {
  id: string;
  kind: FeedAttachmentKind;
  storage_path: string;
  mime: string | null;
  width: number | null;
  height: number | null;
  duration_ms: number | null;
  poster_path: string | null;
}

/** First-attachment preview surfaced on Home feed cards. */
export interface FeedMediaPreview {
  kind: FeedAttachmentKind;
  storage_path: string;
  poster_path: string | null;
}

/** Client → server attachment metadata (after upload to the feed-media bucket). */
export interface FeedAttachmentInput {
  kind: FeedAttachmentKind;
  path: string;
  mime?: string;
  width?: number;
  height?: number;
  duration_ms?: number;
  poster_path?: string;
  size_bytes?: number;
}

/** A single node in the reply tree (from list_post_thread, pre-ordered). */
export interface ThreadNode {
  id: string;
  parent_comment_id: string | null;
  depth: number;
  user_id: string | null;
  author_name: string | null;
  author_is_sheikh: boolean;
  body: string | null;
  is_deleted: boolean;
  removed_reason: string | null;
  created_at: string;
  reply_count: number;
  attachments: FeedAttachment[];
  edited_at: string | null;
}

export type FeedContentType = 'post' | 'answer' | 'comment';

export type FeedReportReason = 'spam' | 'offensive' | 'misinformation' | 'off_topic' | 'other';

/** A row in the staff moderation queue (from staff_list_feed_reports). */
export interface StaffFeedReport {
  id: string;
  content_type: FeedContentType;
  content_id: string;
  post_id: string | null;
  reason: FeedReportReason;
  details: string | null;
  content_excerpt: string;
  content_author_name: string | null;
  reporter_name: string | null;
  created_at: string;
}

export interface FeedPostListItem {
  id: string;
  user_id: string;
  author_name: string;
  title: I18nText;
  body: I18nText;
  status: FeedPostStatus;
  category_id: string | null;
  category_name: I18nText | null;
  assigned_sheikh_id: string | null;
  sheikh_name: string;
  answer_preview: string | null;
  comment_count: number;
  post_media: FeedMediaPreview | null;
  answer_media: FeedMediaPreview | null;
  language: AppLocale;
  created_at: string;
  answered_at: string | null;
  edited_at: string | null;
}

export interface FeedPostDetail {
  id: string;
  user_id: string;
  author_name: string;
  title: I18nText;
  body: I18nText;
  status: FeedPostStatus;
  is_public: boolean;
  category_id: string | null;
  category_name: I18nText | null;
  assigned_sheikh_id: string | null;
  sheikh_name: string;
  sheikh_specialization: I18nText | null;
  language: AppLocale;
  created_at: string;
  answered_at: string | null;
  answer_id: string | null;
  answer_body: string | null;
  answer_audio_path: string | null;
  answer_transcript: string | null;
  answer_transcript_status: TranscriptStatus | null;
  answer_created_at: string | null;
  answer_is_deleted: boolean;
  post_attachments: FeedAttachment[];
  answer_attachments: FeedAttachment[];
  edited_at: string | null;
  answer_sheikh_id: string | null;
  answer_edited_at: string | null;
}

export interface FeedCategory {
  id: string;
  slug: string;
  name: I18nText;
  sort_order: number;
}

export interface FeedComment {
  id: string;
  user_id: string;
  author_name: string;
  body: string;
  parent_comment_id: string | null;
  created_at: string;
}

export interface SheikhProfile {
  user_id: string;
  display_name: string;
  specialization: I18nText;
  bio: string | null;
  credentials: string | null;
  country: string | null;
  contact_email: string | null;
  contact_phone: string | null;
  evidence_paths: string[];
  available_to_answer: boolean;
  pending_questions_count: number;
  verification_status: string;
  created_at: string;
}

export interface AvailableSheikh {
  user_id: string;
  display_name: string;
  specialization: I18nText;
  pending_questions_count: number;
}

export interface MyFeedPost {
  id: string;
  title: I18nText;
  status: FeedPostStatus;
  is_public: boolean;
  category_name: I18nText | null;
  assigned_sheikh_id: string | null;
  sheikh_name: string;
  answer_preview: string | null;
  comment_count: number;
  post_media: FeedMediaPreview | null;
  answer_media: FeedMediaPreview | null;
  language: AppLocale;
  created_at: string;
  answered_at: string | null;
  edited_at: string | null;
}

export interface SheikhQueueItem {
  id: string;
  user_id: string;
  author_name: string;
  title: I18nText;
  body: I18nText;
  category_name: I18nText | null;
  assigned_sheikh_id: string | null;
  language: AppLocale;
  created_at: string;
}

// ---------------------------------------------------------------------------
// Feed posts
// ---------------------------------------------------------------------------

/** Keyset cursor — the (created_at, id) of the last item of the previous page. */
export interface FeedCursor {
  ts: string;
  id: string;
}

export async function listFeedPosts(
  categoryId?: string | null,
  cursor?: FeedCursor | null,
  limit = 20,
): Promise<FeedPostListItem[]> {
  const { data, error } = await supabase.rpc('list_feed_posts', {
    p_category_id: categoryId ?? null,
    p_cursor: cursor?.ts ?? null,
    p_cursor_id: cursor?.id ?? null,
    p_limit: limit,
  } as never);
  if (error) throw error;
  return (data ?? []) as unknown as FeedPostListItem[];
}

export async function getFeedPostDetail(postId: string): Promise<FeedPostDetail | null> {
  const { data, error } = await supabase.rpc('get_feed_post_detail', {
    p_post_id: postId,
  } as never);
  if (error) throw error;
  const rows = data as unknown as FeedPostDetail[];
  return rows?.[0] ?? null;
}

export async function listMyFeedPosts(
  status?: FeedPostStatus | null,
  limit = 50,
): Promise<MyFeedPost[]> {
  const { data, error } = await supabase.rpc('list_my_feed_posts', {
    p_status: status ?? null,
    p_limit: limit,
  } as never);
  if (error) throw error;
  return (data ?? []) as unknown as MyFeedPost[];
}

export async function createFeedPost(input: {
  title: I18nText;
  body?: I18nText;
  categoryId?: string | null;
  assignedSheikhId?: string | null;
  isPublic?: boolean;
  language?: AppLocale;
  attachments?: FeedAttachmentInput[];
}) {
  const { data, error } = await supabase.rpc('create_feed_post', {
    p_title: input.title,
    p_body: input.body ?? {},
    p_category_id: input.categoryId ?? null,
    p_assigned_sheikh_id: input.assignedSheikhId ?? null,
    p_is_public: input.isPublic ?? true,
    p_language: input.language ?? 'en',
    p_attachments: input.attachments ?? [],
  } as never);
  if (error) throw error;
  return data;
}

/**
 * Author-only edit of the question's title/body. Replaces the whole i18n blob
 * (questions are authored in a single language, mirroring createFeedPost) and
 * stamps edited_at server-side so the post is marked as edited.
 */
export async function updateFeedPost(postId: string, title: I18nText, body?: I18nText) {
  // Name cast needed until types.gen.ts is regenerated after `db push`.
  const { data, error } = await supabase.rpc(
    'update_feed_post' as never,
    {
      p_post_id: postId,
      p_title: title,
      p_body: body ?? {},
    } as never,
  );
  if (error) throw error;
  return data;
}

export async function togglePostVisibility(postId: string, isPublic: boolean) {
  const { error } = await supabase.rpc('toggle_post_visibility', {
    p_post_id: postId,
    p_is_public: isPublic,
  } as never);
  if (error) throw error;
}

// ---------------------------------------------------------------------------
// Sheikh
// ---------------------------------------------------------------------------

export async function listAvailableSheikhs(): Promise<AvailableSheikh[]> {
  const { data, error } = await supabase.rpc('list_available_sheikhs', {} as never);
  if (error) throw error;
  return (data ?? []) as unknown as AvailableSheikh[];
}

export async function listSheikhQueue(limit = 50): Promise<SheikhQueueItem[]> {
  const { data, error } = await supabase.rpc('list_sheikh_queue', {
    p_limit: limit,
  } as never);
  if (error) throw error;
  return (data ?? []) as unknown as SheikhQueueItem[];
}

export async function submitFeedAnswer(
  postId: string,
  body?: string | null,
  audioPath?: string | null,
  attachments: FeedAttachmentInput[] = [],
) {
  const { data, error } = await supabase.rpc('submit_feed_answer', {
    p_post_id: postId,
    p_body: body ?? null,
    p_audio_path: audioPath ?? null,
    p_attachments: attachments,
  } as never);
  if (error) throw error;
  return data;
}

/**
 * Edit the written body of an answer (answering sheikh only). Audio, the
 * transcript and attachments are untouched; the server keeps the answer
 * non-empty and stamps edited_at.
 */
export async function updateFeedAnswer(answerId: string, body: string | null) {
  // Name cast needed until types.gen.ts is regenerated after `db push`.
  const { data, error } = await supabase.rpc(
    'update_feed_answer' as never,
    {
      p_answer_id: answerId,
      p_body: body,
    } as never,
  );
  if (error) throw error;
  return data;
}

export async function applySheikh(input: {
  displayName: string;
  specialization: I18nText;
  bio?: string | null;
  credentials: string;
  country: string;
  contactEmail?: string | null;
  contactPhone?: string | null;
  evidencePaths: string[];
}) {
  const { data, error } = await supabase.rpc('apply_sheikh', {
    p_display_name: input.displayName,
    p_specialization: input.specialization,
    p_bio: input.bio ?? null,
    p_credentials: input.credentials,
    p_country: input.country,
    p_contact_email: input.contactEmail ?? null,
    p_contact_phone: input.contactPhone ?? null,
    p_evidence_paths: input.evidencePaths,
  } as never);
  if (error) throw error;
  return data;
}

export async function updateSheikhAvailability(available: boolean) {
  const { error } = await supabase.rpc('update_sheikh_availability', {
    p_available: available,
  } as never);
  if (error) throw error;
}

export async function getSheikhProfile(): Promise<SheikhProfile | null> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const { data, error } = await supabase
    .from('sheikh_profiles' as never)
    .select('*')
    .eq('user_id', user.id)
    .maybeSingle();
  if (error) throw error;
  return data as unknown as SheikhProfile | null;
}

/**
 * Upload one proof document (image or PDF) to the private `sheikh-evidence`
 * bucket and return its storage path. Mirrors `uploadClaimEvidence` in
 * lib/claims.ts. A random suffix avoids collisions when several files are
 * uploaded within the same millisecond.
 */
export async function uploadSheikhEvidence(
  userId: string,
  body: Blob | ArrayBuffer,
  ext: string,
  contentType: string,
): Promise<string> {
  const storagePath = `${userId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const { error } = await supabase.storage
    .from('sheikh-evidence')
    .upload(storagePath, body, { contentType, upsert: false });
  if (error) throw error;
  return storagePath;
}

export async function signSheikhEvidence(path: string, expiresIn = 600): Promise<string> {
  const { data, error } = await supabase.storage
    .from('sheikh-evidence')
    .createSignedUrl(path, expiresIn);
  if (error) throw error;
  return data.signedUrl;
}

// ---------------------------------------------------------------------------
// Comments
// ---------------------------------------------------------------------------

export async function listPostComments(postId: string): Promise<FeedComment[]> {
  const { data, error } = await supabase.rpc('list_post_comments', {
    p_post_id: postId,
  } as never);
  if (error) throw error;
  return (data ?? []) as unknown as FeedComment[];
}

/**
 * The full reply tree for a post, pre-ordered for rendering (scholar-first,
 * then newest-first within each sibling group). Deleted nodes come back as
 * tombstones (null body/author) but still carry depth + children.
 */
export async function listPostThread(postId: string): Promise<ThreadNode[]> {
  const { data, error } = await supabase.rpc('list_post_thread', {
    p_post_id: postId,
  } as never);
  if (error) throw error;
  return (data ?? []) as unknown as ThreadNode[];
}

// ---------------------------------------------------------------------------
// Reports + staff moderation
// ---------------------------------------------------------------------------

export async function reportFeedContent(
  contentType: FeedContentType,
  contentId: string,
  reason: FeedReportReason,
  details?: string | null,
) {
  const { error } = await supabase.rpc('report_feed_content', {
    p_content_type: contentType,
    p_content_id: contentId,
    p_reason: reason,
    p_details: details ?? null,
  } as never);
  if (error) throw error;
}

export async function staffListFeedReports(limit = 50): Promise<StaffFeedReport[]> {
  const { data, error } = await supabase.rpc('staff_list_feed_reports', {
    p_limit: limit,
  } as never);
  if (error) throw error;
  return (data ?? []) as unknown as StaffFeedReport[];
}

export async function staffModerateFeedContent(
  contentType: FeedContentType,
  contentId: string,
  action: 'remove' | 'restore' | 'dismiss',
  notes?: string | null,
) {
  const { error } = await supabase.rpc('staff_moderate_feed_content', {
    p_content_type: contentType,
    p_content_id: contentId,
    p_action: action,
    p_notes: notes ?? null,
  } as never);
  if (error) throw error;
}

// ---------------------------------------------------------------------------
// Search (full-text + fuzzy across questions, answers, replies)
// ---------------------------------------------------------------------------

export interface FeedSearchResult {
  post_id: string;
  surface: 'question' | 'answer' | 'reply';
  node_id: string | null;
  title: I18nText;
  snippet: string | null;
  author_name: string | null;
  rank: number;
  created_at: string;
}

export async function searchFeed(query: string, limit = 30): Promise<FeedSearchResult[]> {
  const { data, error } = await supabase.rpc('search_feed', {
    p_query: query,
    p_limit: limit,
  } as never);
  if (error) throw error;
  return (data ?? []) as unknown as FeedSearchResult[];
}

export async function createFeedComment(
  postId: string,
  body: string | null,
  parentCommentId?: string | null,
  attachments: FeedAttachmentInput[] = [],
) {
  const { data, error } = await supabase.rpc('create_feed_comment', {
    p_post_id: postId,
    p_body: body ?? null,
    p_parent_comment_id: parentCommentId ?? null,
    p_attachments: attachments,
  } as never);
  if (error) throw error;
  return data;
}

/** Author-only edit of a reply's body; the server stamps edited_at. */
export async function updateFeedComment(commentId: string, body: string | null) {
  // Name cast needed until types.gen.ts is regenerated after `db push`.
  const { data, error } = await supabase.rpc(
    'update_feed_comment' as never,
    {
      p_comment_id: commentId,
      p_body: body,
    } as never,
  );
  if (error) throw error;
  return data;
}

export async function deleteFeedComment(commentId: string) {
  const { error } = await supabase.rpc('delete_feed_comment', {
    p_comment_id: commentId,
  } as never);
  if (error) throw error;
}

// ---------------------------------------------------------------------------
// Categories
// ---------------------------------------------------------------------------

export async function listFeedCategories(): Promise<FeedCategory[]> {
  const { data, error } = await supabase
    .from('feed_categories' as never)
    .select('*')
    .order('sort_order', { ascending: true });
  if (error) throw error;
  return (data ?? []) as unknown as FeedCategory[];
}

// ---------------------------------------------------------------------------
// Audio
// ---------------------------------------------------------------------------

export async function uploadFeedAudio(
  userId: string,
  postId: string,
  uri: string,
  mime = 'audio/m4a',
): Promise<string> {
  const ext = mime.includes('m4a') ? 'm4a' : mime.includes('mp3') ? 'mp3' : 'webm';
  const path = `${userId}/${postId}/answer.${ext}`;

  const body = await readUploadBody(uri);

  const { error } = await supabase.storage
    .from('feed-audio')
    .upload(path, body, { contentType: mime, upsert: true });
  if (error) throw error;
  return path;
}

export async function signFeedAudio(path: string, expiresIn = 3600): Promise<string> {
  const { data, error } = await supabase.storage
    .from('feed-audio')
    .createSignedUrl(path, expiresIn);
  if (error) throw error;
  return data.signedUrl;
}

// ---------------------------------------------------------------------------
// Media (images + videos) — public `feed-media` bucket (CDN, no signing)
// ---------------------------------------------------------------------------

/** Resolve a feed-media storage path to its public (CDN) URL. */
export function getPublicMediaUrl(path: string): string {
  return supabase.storage.from('feed-media').getPublicUrl(path).data.publicUrl;
}

/**
 * Upload one image or video to the public `feed-media` bucket and return its
 * storage path + public URL. Mirrors `uploadFeedAudio`; a random suffix avoids
 * collisions. Video posters are uploaded with kind `image`.
 */
export async function uploadFeedMedia(
  userId: string,
  uri: string,
  kind: FeedAttachmentKind,
  mime: string,
): Promise<{ path: string; publicUrl: string }> {
  const ext = mime.split('/')[1]?.split(';')[0] || (kind === 'video' ? 'mp4' : 'jpg');
  const path = `${userId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;

  const body = await readUploadBody(uri);

  const { error } = await supabase.storage
    .from('feed-media')
    .upload(path, body, { contentType: mime, upsert: false });
  if (error) throw error;
  return { path, publicUrl: getPublicMediaUrl(path) };
}

// ---------------------------------------------------------------------------
// Realtime
// ---------------------------------------------------------------------------

export function subscribeToFeedPosts(onChange: () => void) {
  const channel = supabase
    .channel(`feed_posts:public:${Math.random().toString(36).slice(2)}`)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'feed_posts',
      },
      () => onChange(),
    )
    .subscribe();
  return () => {
    supabase.removeChannel(channel);
  };
}

export function subscribeToPostComments(postId: string, onChange: () => void) {
  const channel = supabase
    .channel(`feed_comments:${postId}:${Math.random().toString(36).slice(2)}`)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'feed_comments',
        filter: `post_id=eq.${postId}`,
      },
      () => onChange(),
    )
    .subscribe();
  return () => {
    supabase.removeChannel(channel);
  };
}

export function subscribeToFeedAnswers(postId: string, onChange: () => void) {
  const channel = supabase
    .channel(`feed_answers:${postId}:${Math.random().toString(36).slice(2)}`)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'feed_answers',
        filter: `post_id=eq.${postId}`,
      },
      () => onChange(),
    )
    .subscribe();
  return () => {
    supabase.removeChannel(channel);
  };
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

export function pickI18n(text: I18nText | null | undefined, locale: string): string {
  if (!text) return '';
  const key = locale.slice(0, 2) as keyof I18nText;
  return text[key] || text.en || Object.values(text).find(Boolean) || '';
}

export function timeAgo(dateStr: string): { key: string; vars: Record<string, number> } {
  const diff = Date.now() - new Date(dateStr).getTime();
  const minutes = Math.floor(diff / 60_000);
  if (minutes < 1) return { key: 'time.justNow', vars: {} };
  if (minutes < 60) return { key: 'time.minAgo', vars: { m: minutes } };
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return { key: 'time.hAgo', vars: { h: hours } };
  const days = Math.floor(hours / 24);
  if (days < 30) return { key: 'time.dAgo', vars: { d: days } };
  const months = Math.floor(days / 30);
  if (months < 12) return { key: 'time.moAgo', vars: { mo: months } };
  return { key: 'time.yAgo', vars: { y: Math.floor(days / 365) } };
}
