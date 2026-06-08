-- ============================================================================
-- Feed Q&A — full-text + fuzzy search across questions, answers and replies
-- ============================================================================
-- Indexes every searchable surface (incl. replies deep in the tree) and returns
-- deep-link targets (post_id + node_id). Uses the language-neutral `simple`
-- tsvector config so en/ar/ur all match, plus pg_trgm (already enabled in
-- 20260522000001_extensions.sql) for typo/substring tolerance.
-- ============================================================================

-- ---- immutable helper: flatten an i18n jsonb blob to one searchable string --
create or replace function public.i18n_text(p jsonb)
returns text
language sql
immutable
as $$
  select trim(both ' ' from
    coalesce(p->>'en', '') || ' ' || coalesce(p->>'ar', '') || ' ' || coalesce(p->>'ur', ''));
$$;

-- ---- generated tsvector columns (Postgres keeps them in sync) ----------------
alter table public.feed_posts
  add column if not exists search_doc tsvector
  generated always as (
    to_tsvector('simple', public.i18n_text(title) || ' ' || public.i18n_text(body))
  ) stored;

alter table public.feed_answers
  add column if not exists search_doc tsvector
  generated always as (
    to_tsvector('simple', coalesce(body, '') || ' ' || coalesce(transcript, ''))
  ) stored;

alter table public.feed_comments
  add column if not exists search_doc tsvector
  generated always as (to_tsvector('simple', coalesce(body, ''))) stored;

create index if not exists feed_posts_search_idx    on public.feed_posts    using gin (search_doc);
create index if not exists feed_answers_search_idx  on public.feed_answers  using gin (search_doc);
create index if not exists feed_comments_search_idx on public.feed_comments using gin (search_doc);

-- trigram indexes for fuzzy / substring matching
create index if not exists feed_posts_trgm_idx
  on public.feed_posts using gin (public.i18n_text(title) extensions.gin_trgm_ops);
create index if not exists feed_answers_trgm_idx
  on public.feed_answers using gin (body extensions.gin_trgm_ops);
create index if not exists feed_comments_trgm_idx
  on public.feed_comments using gin (body extensions.gin_trgm_ops);

-- ---- search_feed -------------------------------------------------------------
create or replace function public.search_feed(
  p_query text,
  p_limit int default 30
) returns table (
  post_id     uuid,
  surface     text,   -- 'question' | 'answer' | 'reply'
  node_id     uuid,   -- comment id for replies, else null
  title       jsonb,
  snippet     text,
  author_name text,
  rank        real,
  created_at  timestamptz
)
language plpgsql
stable
security definer
set search_path = public, extensions
as $$
declare
  v_q    tsquery := websearch_to_tsquery('simple', coalesce(p_query, ''));
  v_trgm text    := lower(trim(coalesce(p_query, '')));
begin
  if v_trgm = '' then return; end if;

  return query
  select * from (
    -- Questions
    select fp.id as post_id, 'question'::text as surface, null::uuid as node_id,
           fp.title,
           left(public.i18n_text(fp.body), 160) as snippet,
           coalesce(pr.display_name, '') as author_name,
           (ts_rank(fp.search_doc, v_q) + word_similarity(v_trgm, public.i18n_text(fp.title)))::real as rank,
           fp.created_at
      from public.feed_posts fp
      left join public.profiles pr on pr.id = fp.user_id
     where fp.status = 'published' and fp.is_public
       and (fp.search_doc @@ v_q or v_trgm <% public.i18n_text(fp.title))
    union all
    -- Answers
    select fp.id, 'answer'::text, null::uuid,
           fp.title, left(fa.body, 160), coalesce(sp.display_name, ''),
           (ts_rank(fa.search_doc, v_q) + word_similarity(v_trgm, coalesce(fa.body, '')))::real,
           fa.created_at
      from public.feed_answers fa
      join public.feed_posts fp on fp.id = fa.post_id
      left join public.sheikh_profiles sp on sp.user_id = fa.sheikh_id
     where fp.status = 'published' and fp.is_public and fa.deleted_at is null
       and (fa.search_doc @@ v_q or v_trgm <% coalesce(fa.body, ''))
    union all
    -- Replies (tree nodes)
    select fp.id, 'reply'::text, fc.id,
           fp.title, left(fc.body, 160), coalesce(pc.display_name, ''),
           (ts_rank(fc.search_doc, v_q) + word_similarity(v_trgm, coalesce(fc.body, '')))::real,
           fc.created_at
      from public.feed_comments fc
      join public.feed_posts fp on fp.id = fc.post_id
      left join public.profiles pc on pc.id = fc.user_id
     where fp.status = 'published' and fp.is_public and fc.deleted_at is null
       and (fc.search_doc @@ v_q or v_trgm <% coalesce(fc.body, ''))
  ) results
  order by rank desc, created_at desc
  limit greatest(1, least(p_limit, 50));
end;
$$;

revoke all on function public.search_feed(text, int) from public;
grant execute on function public.search_feed(text, int) to authenticated;
