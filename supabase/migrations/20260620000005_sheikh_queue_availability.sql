-- ============================================================================
-- Feed Q&A — the queue respects sheikh availability for pool questions
-- ============================================================================
-- The feed_posts_select_pool RLS policy already requires available_to_answer,
-- but list_sheikh_queue fed unavailable sheikhs the whole pool anyway. With
-- the availability toggle now in the app, the queue follows the same rule:
-- directly-assigned questions always show; pool questions only while the
-- sheikh is available. (Answering a pool question you already opened stays
-- allowed — availability only stops new ones from being offered.)
-- ============================================================================

create or replace function public.list_sheikh_queue(
  p_limit int default 50
) returns table (
  id                  uuid,
  user_id             uuid,
  author_name         text,
  title               jsonb,
  body                jsonb,
  category_name       jsonb,
  assigned_sheikh_id  uuid,
  language            public.app_locale,
  created_at          timestamptz
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare v_caller uuid := auth.uid();
begin
  if v_caller is null then raise exception 'auth required'; end if;

  -- Must be a verified sheikh
  if not exists (
    select 1 from public.sheikh_profiles sp
    where sp.user_id = v_caller and sp.verification_status = 'verified'
  ) then
    raise exception 'not a verified sheikh';
  end if;

  return query
    select
      fp.id, fp.user_id,
      coalesce(p.display_name, '') as author_name,
      fp.title, fp.body,
      fc.name as category_name,
      fp.assigned_sheikh_id,
      fp.language,
      fp.created_at
    from public.feed_posts fp
    left join public.profiles        p  on p.id  = fp.user_id
    left join public.feed_categories fc on fc.id = fp.category_id
    where fp.status = 'pending_sheikh'
      and (
        fp.assigned_sheikh_id = v_caller
        or (fp.assigned_sheikh_id is null
            and exists (
              select 1 from public.sheikh_profiles sp
              where sp.user_id = v_caller and sp.available_to_answer
            ))
      )
    order by fp.created_at asc
    limit greatest(1, least(p_limit, 100));
end;
$$;

revoke all on function public.list_sheikh_queue(int) from public;
grant execute on function public.list_sheikh_queue(int) to authenticated;
