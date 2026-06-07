import { supabase } from './supabase';

export type I18nText = { en?: string; ar?: string; ur?: string };

export type FeedPostStatus = 'pending_sheikh' | 'answered_private' | 'published';

export type TranscriptStatus = 'pending' | 'done' | 'failed';

export type AppLocale = 'en' | 'ar' | 'ur';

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
  language: AppLocale;
  created_at: string;
  answered_at: string | null;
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
  language: AppLocale;
  created_at: string;
  answered_at: string | null;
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

export async function listFeedPosts(
  categoryId?: string | null,
  cursor?: string | null,
  limit = 20,
): Promise<FeedPostListItem[]> {
  const { data, error } = await supabase.rpc('list_feed_posts', {
    p_category_id: categoryId ?? null,
    p_cursor: cursor ?? null,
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
}) {
  const { data, error } = await supabase.rpc('create_feed_post', {
    p_title: input.title,
    p_body: input.body ?? {},
    p_category_id: input.categoryId ?? null,
    p_assigned_sheikh_id: input.assignedSheikhId ?? null,
    p_is_public: input.isPublic ?? true,
    p_language: input.language ?? 'en',
  } as never);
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
) {
  const { data, error } = await supabase.rpc('submit_feed_answer', {
    p_post_id: postId,
    p_body: body ?? null,
    p_audio_path: audioPath ?? null,
  } as never);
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

export async function createFeedComment(
  postId: string,
  body: string,
  parentCommentId?: string | null,
) {
  const { data, error } = await supabase.rpc('create_feed_comment', {
    p_post_id: postId,
    p_body: body,
    p_parent_comment_id: parentCommentId ?? null,
  } as never);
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

  const response = await fetch(uri);
  const blob = await response.blob();

  const { error } = await supabase.storage
    .from('feed-audio')
    .upload(path, blob, { contentType: mime, upsert: true });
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
  return { key: 'time.dAgo', vars: { d: days } };
}
