-- ============================================================================
-- Feed Q&A — keyset pagination + transcript snippets in search
-- ============================================================================
-- 1) list_feed_posts paginated on created_at alone with a strict `<` — posts
--    sharing a timestamp with the page boundary were silently skipped, and
--    ordering among ties was nondeterministic. The cursor becomes the keyset
--    (created_at, id). The old 3-arg signature is DROPped and recreated with a
--    trailing DEFAULT (the repo's usual trick), so a live app that still omits
--    p_cursor_id resolves to this function and keeps the old behaviour
--    (the zero-uuid coalesce makes the row comparison degenerate to `<`).
--
-- 2) search_feed matched audio answers through their transcript (it's in the
--    tsvector) but built the snippet from body only — transcript hits rendered
--    with a blank snippet. Fall back to the transcript.
-- ============================================================================

drop function if exists public.list_feed_posts(uuid, timestamptz, int);

create or replace function public.list_feed_posts(
  p_category_id uuid        default null,
  p_cursor      timestamptz default null,
  p_limit       int         default 20,
  p_cursor_id   uuid        default null
) returns table (
  id                 uuid,
  user_id            uuid,
  author_name        text,
  title              jsonb,
  body               jsonb,
  status             public.feed_post_status,
  category_id        uuid,
  category_name      jsonb,
  assigned_sheikh_id uuid,
  sheikh_name        text,
  answer_preview     text,
  comment_count      bigint,
  post_media         jsonb,
  answer_media       jsonb,
  language           public.app_locale,
  created_at         timestamptz,
  answered_at        timestamptz
)
language sql
stable
security definer
set search_path = public
as $$
  select
    fp.id, fp.user_id,
    coalesce(p.display_name, '') as author_name,
    fp.title, fp.body, fp.status,
    fp.category_id, fc.name as category_name,
    fp.assigned_sheikh_id,
    coalesce(sp.display_name, '') as sheikh_name,
    case when fa.deleted_at is null then left(fa.body, 200) end as answer_preview,
    (select count(*) from public.feed_comments c
      where c.post_id = fp.id and c.deleted_at is null) as comment_count,
    public._feed_media_preview('post', fp.id) as post_media,
    case when fa.deleted_at is null
      then public._feed_media_preview('answer', fa.id) end as answer_media,
    fp.language, fp.created_at, fp.answered_at
  from public.feed_posts fp
  left join public.profiles        p  on p.id  = fp.user_id
  left join public.feed_categories fc on fc.id = fp.category_id
  left join public.sheikh_profiles sp on sp.user_id = fp.assigned_sheikh_id
  left join public.feed_answers    fa on fa.post_id = fp.id
  where fp.status = 'published' and fp.is_public and fp.removed_at is null
    and (p_category_id is null or fp.category_id = p_category_id)
    and (p_cursor is null
         or (fp.created_at, fp.id)
            < (p_cursor, coalesce(p_cursor_id, '00000000-0000-0000-0000-000000000000'::uuid)))
  order by fp.created_at desc, fp.id desc
  limit greatest(1, least(p_limit, 50));
$$;

revoke all on function public.list_feed_posts(uuid, timestamptz, int, uuid) from public;
grant execute on function public.list_feed_posts(uuid, timestamptz, int, uuid) to authenticated;

-- ============================================================================
-- search_feed — snippet falls back to the transcript for audio answers
-- (otherwise identical to 20260619000003_feed_post_removal)
-- ============================================================================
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
     where fp.status = 'published' and fp.is_public and fp.removed_at is null
       and (fp.search_doc @@ v_q or v_trgm <% public.i18n_text(fp.title))
    union all
    -- Answers (audio answers match via transcript — snippet follows suit)
    select fp.id, 'answer'::text, null::uuid,
           fp.title, left(coalesce(fa.body, fa.transcript), 160), coalesce(sp.display_name, ''),
           (ts_rank(fa.search_doc, v_q) + word_similarity(v_trgm, coalesce(fa.body, fa.transcript, '')))::real,
           fa.created_at
      from public.feed_answers fa
      join public.feed_posts fp on fp.id = fa.post_id
      left join public.sheikh_profiles sp on sp.user_id = fa.sheikh_id
     where fp.status = 'published' and fp.is_public and fp.removed_at is null
       and fa.deleted_at is null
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
     where fp.status = 'published' and fp.is_public and fp.removed_at is null
       and fc.deleted_at is null
       and (fc.search_doc @@ v_q or v_trgm <% coalesce(fc.body, ''))
  ) results
  order by rank desc, created_at desc
  limit greatest(1, least(p_limit, 50));
end;
$$;

revoke all on function public.search_feed(text, int) from public;
grant execute on function public.search_feed(text, int) to authenticated;
