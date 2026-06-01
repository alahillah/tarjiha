-- ============================================================================
-- Ask the Imam — semantic search scaffold (OPTIONAL re-rank layer)
-- ============================================================================
-- The lexical search (FTS 'simple' + pg_trgm) in 20260616000003 is the working
-- default and needs no external services. This migration adds an OPTIONAL vector
-- embedding column so a future embedding pipeline can re-rank candidates for
-- better recall on paraphrased questions across en/ar/ur.
--
-- It is intentionally additive and safe to ship before any embeddings exist:
--   * embedding is nullable; rows without it keep working via lexical search.
--   * search_qa_knowledge_hybrid() falls back to the lexical score when no query
--     embedding is supplied, so the app behaves identically until embeddings are
--     backfilled by the (separate) `qa-embed` Edge Function.
--
-- Follow-up (NOT in this migration — requires an embedding provider API key set
-- as a Supabase secret): deploy supabase/functions/qa-embed to populate
-- qa_knowledge.embedding on publish and to embed incoming queries.
-- ============================================================================

create extension if not exists vector with schema extensions;

alter table public.qa_knowledge
  add column if not exists embedding extensions.vector(1536);

-- Approximate-nearest-neighbour index (cosine). Safe with zero populated rows.
create index if not exists qa_knowledge_embedding_idx
  on public.qa_knowledge
  using ivfflat (embedding extensions.vector_cosine_ops)
  with (lists = 100);

-- Hybrid search: lexical score, optionally blended with vector similarity when a
-- query embedding is provided. p_embedding null => pure lexical (current default).
create or replace function public.search_qa_knowledge_hybrid(
  p_q        text,
  p_embedding extensions.vector(1536),
  p_mosque   uuid,
  p_language public.app_locale,
  p_limit    int
) returns table (
  id        uuid,
  question  text,
  answer    text,
  madhhab   text,
  language  public.app_locale,
  mosque_id uuid,
  sheikh_id uuid,
  helpful_count int,
  score     real
)
language sql
stable
security definer
set search_path = public
as $$
  select k.id, k.question, k.answer, k.madhhab, k.language, k.mosque_id, k.sheikh_id,
         k.helpful_count,
         (
           0.5 * ts_rank_cd(k.search_vector, websearch_to_tsquery('simple', coalesce(p_q, '')))
           + 0.2 * extensions.similarity(k.question, coalesce(p_q, ''))
           + case
               when p_embedding is null or k.embedding is null then 0.0
               else 0.3 * (1.0 - (k.embedding OPERATOR(extensions.<=>) p_embedding))
             end
         )::real as score
  from public.qa_knowledge k
  where k.visibility = 'published'
    and (p_mosque is null or k.mosque_id is null or k.mosque_id = p_mosque)
    and (p_language is null or k.language = p_language
         or k.search_vector @@ websearch_to_tsquery('simple', coalesce(p_q, ''))
         or extensions.similarity(k.question, coalesce(p_q, '')) > 0.1)
  order by score desc
  limit greatest(1, least(coalesce(p_limit, 5), 20));
$$;
revoke all on function public.search_qa_knowledge_hybrid(text, extensions.vector, uuid, public.app_locale, int) from public;
grant execute on function public.search_qa_knowledge_hybrid(text, extensions.vector, uuid, public.app_locale, int) to authenticated;
