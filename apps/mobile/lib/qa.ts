import { Platform } from 'react-native';
import { supabase } from './supabase';
import type { Database } from '@tarjiha/supabase';

const QA_BUCKET = 'qa-attachments';

export type QaAttachmentType = 'audio' | 'image' | 'file';

export type QaAttachment = {
  type: QaAttachmentType;
  path: string;
  mime: string;
  name?: string;
  size?: number;
  duration?: number;
  width?: number;
  height?: number;
};

function mimeToExt(mime: string): string {
  const map: Record<string, string> = {
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'image/gif': 'gif',
    'audio/m4a': 'm4a',
    'audio/mp4': 'm4a',
    'audio/mpeg': 'mp3',
    'audio/aac': 'aac',
    'application/pdf': 'pdf',
  };
  return map[mime] ?? mime.split('/').pop() ?? 'bin';
}

export async function uploadQaAttachment(opts: {
  threadId: string;
  uri: string;
  type: QaAttachmentType;
  mime: string;
  name?: string;
  size?: number;
  duration?: number;
  width?: number;
  height?: number;
}): Promise<QaAttachment> {
  const ext = opts.name?.split('.').pop()?.toLowerCase() ?? mimeToExt(opts.mime);
  const rand = Math.random().toString(36).slice(2, 8);
  const path = `${opts.threadId}/${Date.now()}-${rand}.${ext}`;
  const body =
    Platform.OS === 'web'
      ? await (await fetch(opts.uri)).blob()
      : await (await fetch(opts.uri)).arrayBuffer();
  const { error } = await supabase.storage
    .from(QA_BUCKET)
    .upload(path, body as Blob | ArrayBuffer, {
      contentType: opts.mime,
      upsert: false,
    });
  if (error) throw error;
  return {
    type: opts.type,
    path,
    mime: opts.mime,
    name: opts.name,
    size: opts.size,
    duration: opts.duration,
    width: opts.width,
    height: opts.height,
  };
}

export async function signQaAttachment(path: string, expiresIn = 3600): Promise<string> {
  const { data, error } = await supabase.storage.from(QA_BUCKET).createSignedUrl(path, expiresIn);
  if (error) throw error;
  return data.signedUrl;
}

export type QaScope = Database['public']['Enums']['qa_scope'];
export type QaStatus = Database['public']['Enums']['qa_status'];
export type QaVisibility = Database['public']['Enums']['qa_visibility'];
export type QaReportTarget = Database['public']['Enums']['qa_report_target'];
export type SheikhStatus = Database['public']['Enums']['sheikh_status'];
export type AppLocale = Database['public']['Enums']['app_locale'];

export type QaThreadListItem = Database['public']['Functions']['qa_my_threads']['Returns'][number];
export type QaThreadDetail = Database['public']['Functions']['qa_get_thread']['Returns'][number];
// `transcript`/`transcript_status` are added by 20260617000001_qa_voice_transcription.
// Declared here as an intersection so the app type-checks before `pnpm db:types`
// regenerates types.gen.ts (the intersection stays compatible afterwards).
export type QaMessage = Database['public']['Functions']['qa_thread_messages']['Returns'][number] & {
  transcript?: string | null;
  transcript_status?: 'pending' | 'done' | 'failed' | null;
};
export type QaMosqueInboxItem =
  Database['public']['Functions']['qa_mosque_inbox']['Returns'][number];
export type QaSheikhInboxItem =
  Database['public']['Functions']['qa_sheikh_inbox']['Returns'][number];
export type QaKnowledgeItem =
  Database['public']['Functions']['qa_list_knowledge']['Returns'][number];
export type QaSearchHit = Database['public']['Functions']['search_qa_knowledge']['Returns'][number];
export type QaLibraryItem =
  Database['public']['Functions']['qa_list_knowledge_localized']['Returns'][number];
export type QaLibraryHit =
  Database['public']['Functions']['search_qa_knowledge_localized']['Returns'][number];
export type VerifiedSheikh =
  Database['public']['Functions']['list_verified_sheikhs']['Returns'][number];
export type SheikhProfile = Database['public']['Functions']['my_sheikh_profile']['Returns'][number];

// ---- asking + messaging -----------------------------------------------------
export async function askQuestion(input: {
  scope: QaScope;
  mosqueId?: string | null;
  sheikhId?: string | null;
  categoryId?: string | null;
  language: AppLocale;
  title: string;
  body: string;
  visibility?: QaVisibility;
  anonymous?: boolean;
}): Promise<string> {
  const { data, error } = await supabase.rpc('qa_ask', {
    p_scope: input.scope,
    p_mosque: input.mosqueId ?? null,
    p_sheikh_id: input.sheikhId ?? null,
    p_category: input.categoryId ?? null,
    p_language: input.language,
    p_title: input.title,
    p_body: input.body,
    p_visibility: input.visibility ?? 'private',
    p_anonymous: Boolean(input.anonymous),
  });
  if (error) throw error;
  return data as string;
}

export async function postMessage(input: {
  threadId: string;
  body: string;
  attachments?: QaAttachment[];
  isAnswer?: boolean;
}): Promise<string> {
  const { data, error } = await supabase.rpc('qa_post_message', {
    p_thread: input.threadId,
    p_body: input.body,
    p_attachments: (input.attachments ?? []) as never,
    p_is_answer: Boolean(input.isAnswer),
  });
  if (error) throw error;
  return data as string;
}

export async function setThreadStatus(threadId: string, status: QaStatus): Promise<void> {
  const { error } = await supabase.rpc('qa_set_status', {
    p_thread: threadId,
    p_status: status,
  });
  if (error) throw error;
}

export async function assignThread(threadId: string, toUserId: string): Promise<void> {
  const { error } = await supabase.rpc('qa_assign', {
    p_thread: threadId,
    p_to: toUserId,
  });
  if (error) throw error;
}

export async function claimThread(threadId: string): Promise<void> {
  const { error } = await supabase.rpc('sheikh_claim_thread', {
    p_thread: threadId,
  });
  if (error) throw error;
}

export async function publishAnswer(input: {
  threadId: string;
  question: string;
  answer: string;
  categoryId?: string | null;
  madhhab?: string | null;
}): Promise<string> {
  const { data, error } = await supabase.rpc('qa_publish', {
    p_thread: input.threadId,
    p_question: input.question,
    p_answer: input.answer,
    p_category: input.categoryId ?? null,
    p_madhhab: input.madhhab ?? null,
  });
  if (error) throw error;
  return data as string;
}

// ---- reads ------------------------------------------------------------------
export async function listMyThreads(): Promise<QaThreadListItem[]> {
  const { data, error } = await supabase.rpc('qa_my_threads');
  if (error) throw error;
  return data ?? [];
}

export async function getThread(threadId: string): Promise<QaThreadDetail | null> {
  const { data, error } = await supabase.rpc('qa_get_thread', {
    p_thread: threadId,
  });
  if (error) throw error;
  return data?.[0] ?? null;
}

export async function listThreadMessages(threadId: string): Promise<QaMessage[]> {
  const { data, error } = await supabase.rpc('qa_thread_messages', {
    p_thread: threadId,
  });
  if (error) throw error;
  return data ?? [];
}

export async function markThreadRead(threadId: string): Promise<void> {
  const { error } = await supabase.rpc('qa_mark_read', { p_thread: threadId });
  if (error) throw error;
}

export async function listMosqueInbox(mosqueId: string): Promise<QaMosqueInboxItem[]> {
  const { data, error } = await supabase.rpc('qa_mosque_inbox', {
    p_mosque: mosqueId,
  });
  if (error) throw error;
  return data ?? [];
}

export async function listSheikhInbox(): Promise<QaSheikhInboxItem[]> {
  const { data, error } = await supabase.rpc('qa_sheikh_inbox');
  if (error) throw error;
  return data ?? [];
}

// ---- knowledge base ---------------------------------------------------------
export async function searchKnowledge(input: {
  query: string;
  mosqueId?: string | null;
  language?: AppLocale | null;
  limit?: number;
}): Promise<QaSearchHit[]> {
  const { data, error } = await supabase.rpc('search_qa_knowledge', {
    p_q: input.query,
    p_mosque: input.mosqueId ?? null,
    p_language: input.language ?? null,
    p_limit: input.limit ?? 5,
  });
  if (error) throw error;
  return data ?? [];
}

export async function listKnowledge(input: {
  mosqueId?: string | null;
  categoryId?: string | null;
  limit?: number;
}): Promise<QaKnowledgeItem[]> {
  const { data, error } = await supabase.rpc('qa_list_knowledge', {
    p_mosque: input.mosqueId ?? null,
    p_category: input.categoryId ?? null,
    p_limit: input.limit ?? 20,
  });
  if (error) throw error;
  return data ?? [];
}

// Localized reads for the public Library: the card comes back in the viewer's
// locale (translation if available, else original) plus the original text and
// flags so the UI can offer "view original" + a machine-translation note.
export async function listKnowledgeLocalized(input: {
  locale: AppLocale;
  mosqueId?: string | null;
  categoryId?: string | null;
  limit?: number;
}): Promise<QaLibraryItem[]> {
  const { data, error } = await supabase.rpc('qa_list_knowledge_localized', {
    p_mosque: input.mosqueId ?? null,
    p_category: input.categoryId ?? null,
    p_locale: input.locale,
    p_limit: input.limit ?? 30,
  });
  if (error) throw error;
  return data ?? [];
}

export async function searchKnowledgeLocalized(input: {
  query: string;
  locale: AppLocale;
  mosqueId?: string | null;
  limit?: number;
}): Promise<QaLibraryHit[]> {
  const { data, error } = await supabase.rpc('search_qa_knowledge_localized', {
    p_q: input.query,
    p_mosque: input.mosqueId ?? null,
    p_locale: input.locale,
    p_limit: input.limit ?? 15,
  });
  if (error) throw error;
  return data ?? [];
}

export async function voteKnowledge(knowledgeId: string, helpful: boolean): Promise<void> {
  const { error } = await supabase.rpc('qa_feedback_vote', {
    p_knowledge: knowledgeId,
    p_helpful: helpful,
  });
  if (error) throw error;
}

export async function reportContent(input: {
  targetType: QaReportTarget;
  targetId: string;
  reason: string;
}): Promise<void> {
  const { error } = await supabase.rpc('qa_report', {
    p_target_type: input.targetType,
    p_target_id: input.targetId,
    p_reason: input.reason,
  });
  if (error) throw error;
}

// ---- moderation actions -----------------------------------------------------
export type QaReportItem = Database['public']['Functions']['qa_list_reports']['Returns'][number];

export async function setKnowledgeVisibility(
  knowledgeId: string,
  visibility: QaVisibility,
): Promise<void> {
  const { error } = await supabase.rpc('qa_knowledge_set_visibility', {
    p_knowledge: knowledgeId,
    p_visibility: visibility,
  });
  if (error) throw error;
}

export async function editKnowledge(input: {
  knowledgeId: string;
  question: string;
  answer: string;
  madhhab?: string | null;
}): Promise<void> {
  const { error } = await supabase.rpc('qa_knowledge_edit', {
    p_knowledge: input.knowledgeId,
    p_question: input.question,
    p_answer: input.answer,
    p_madhhab: input.madhhab ?? null,
  });
  if (error) throw error;
}

export async function resolveReport(
  reportId: string,
  action: 'dismiss' | 'unpublish',
): Promise<void> {
  const { error } = await supabase.rpc('qa_resolve_report', {
    p_report: reportId,
    p_action: action,
  });
  if (error) throw error;
}

export async function listReports(limit = 50): Promise<QaReportItem[]> {
  const { data, error } = await supabase.rpc('qa_list_reports', { p_limit: limit });
  if (error) throw error;
  return data ?? [];
}

// ---- independent sheikhs ----------------------------------------------------
export async function listVerifiedSheikhs(input?: {
  language?: AppLocale | null;
  topic?: string | null;
  region?: string | null;
  madhhab?: string | null;
}): Promise<VerifiedSheikh[]> {
  const { data, error } = await supabase.rpc('list_verified_sheikhs', {
    p_language: input?.language ?? null,
    p_topic: input?.topic ?? null,
    p_region: input?.region ?? null,
    p_madhhab: input?.madhhab ?? null,
  });
  if (error) throw error;
  return data ?? [];
}

export async function getMySheikhProfile(): Promise<SheikhProfile | null> {
  const { data, error } = await supabase.rpc('my_sheikh_profile');
  if (error) throw error;
  return data?.[0] ?? null;
}

export async function applyAsSheikh(input: {
  displayName: string;
  bio?: string | null;
  qualifications?: string | null;
  ijazahUrl?: string | null;
  madhhab?: string | null;
  approach?: string | null;
  affiliation?: string | null;
  languages: AppLocale[];
  regions?: string[];
  topics?: string[];
}): Promise<SheikhProfile> {
  const { data, error } = await supabase.rpc('sheikh_apply', {
    p_display_name: input.displayName,
    p_bio: input.bio ?? null,
    p_qualifications: input.qualifications ?? null,
    p_ijazah_url: input.ijazahUrl ?? null,
    p_madhhab: input.madhhab ?? null,
    p_approach: input.approach ?? null,
    p_affiliation: input.affiliation ?? null,
    p_languages: input.languages,
    p_regions: input.regions ?? [],
    p_topics: input.topics ?? [],
  });
  if (error) throw error;
  return data as SheikhProfile;
}

export async function staffReviewSheikh(
  userId: string,
  decision: SheikhStatus,
  notes?: string | null,
): Promise<void> {
  const { error } = await supabase.rpc('staff_review_sheikh', {
    p_user: userId,
    p_decision: decision,
    p_notes: notes ?? null,
  });
  if (error) throw error;
}

export type SheikhApplication =
  Database['public']['Functions']['staff_list_sheikh_applications']['Returns'][number];

export async function listSheikhApplications(limit = 50): Promise<SheikhApplication[]> {
  const { data, error } = await supabase.rpc('staff_list_sheikh_applications', {
    p_limit: limit,
  });
  if (error) throw error;
  return data ?? [];
}

// ---- realtime ---------------------------------------------------------------
export function subscribeToThread(threadId: string, onChange: () => void) {
  const channel = supabase
    .channel(`qa:${threadId}`)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'qa_messages',
        filter: `thread_id=eq.${threadId}`,
      },
      () => onChange(),
    )
    .subscribe();
  return () => {
    supabase.removeChannel(channel);
  };
}
