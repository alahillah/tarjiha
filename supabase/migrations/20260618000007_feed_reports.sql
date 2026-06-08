-- ============================================================================
-- Feed Q&A — user reports + staff moderation
-- ============================================================================
-- Any authenticated user can report a question, answer or reply; reports land
-- in a staff-only queue. Staff remove (soft-delete) or restore content and
-- resolve/dismiss the reports. Mirrors the mosque `flags` pattern
-- (20260602000001_moderation.sql). Enums live in *_feed_media_enums.sql.
-- ============================================================================

create table public.feed_reports (
  id             uuid primary key default gen_random_uuid(),
  content_type   public.feed_content_type not null,
  content_id     uuid not null,
  reporter_id    uuid not null references auth.users(id) on delete cascade,
  reason         public.feed_report_reason not null,
  details        text,
  status         public.feed_report_status not null default 'open',
  resolver_id    uuid references auth.users(id) on delete set null,
  resolver_notes text,
  resolved_at    timestamptz,
  created_at     timestamptz not null default now(),
  constraint feed_reports_one_per_reporter unique (content_type, content_id, reporter_id)
);

create index feed_reports_open_idx on public.feed_reports (status, created_at) where status = 'open';
create index feed_reports_content_idx on public.feed_reports (content_type, content_id);

alter table public.feed_reports enable row level security;

create policy "feed_reports_select_own"
  on public.feed_reports for select to authenticated
  using (reporter_id = auth.uid());

create policy "feed_reports_select_staff"
  on public.feed_reports for select to authenticated
  using (public.is_staff(auth.uid()));

revoke insert, update, delete on public.feed_reports from authenticated;

-- ---- report_feed_content (any authenticated user; deduped per reporter) ------
create or replace function public.report_feed_content(
  p_content_type public.feed_content_type,
  p_content_id   uuid,
  p_reason       public.feed_report_reason,
  p_details      text default null
) returns void
language plpgsql
security definer
set search_path = public
as $$
declare v_exists boolean;
begin
  if auth.uid() is null then raise exception 'auth required'; end if;

  v_exists := case p_content_type
    when 'post'    then exists (select 1 from public.feed_posts    where id = p_content_id)
    when 'answer'  then exists (select 1 from public.feed_answers  where id = p_content_id)
    when 'comment' then exists (select 1 from public.feed_comments where id = p_content_id)
  end;
  if not coalesce(v_exists, false) then raise exception 'content not found'; end if;

  insert into public.feed_reports (content_type, content_id, reporter_id, reason, details)
  values (p_content_type, p_content_id, auth.uid(), p_reason,
          nullif(trim(coalesce(p_details, '')), ''))
  on conflict (content_type, content_id, reporter_id) do update set
    reason     = excluded.reason,
    details    = excluded.details,
    status     = 'open',
    created_at = now();

  perform public.audit('feed_report.created', null, p_content_id,
    jsonb_build_object('type', p_content_type, 'reason', p_reason));
end;
$$;

revoke all on function public.report_feed_content(public.feed_content_type, uuid, public.feed_report_reason, text) from public;
grant execute on function public.report_feed_content(public.feed_content_type, uuid, public.feed_report_reason, text) to authenticated;

-- ---- staff_list_feed_reports (open queue with a content preview) -------------
create or replace function public.staff_list_feed_reports(
  p_limit int default 50
) returns table (
  id                  uuid,
  content_type        public.feed_content_type,
  content_id          uuid,
  post_id             uuid,
  reason              public.feed_report_reason,
  details             text,
  content_excerpt     text,
  content_author_name text,
  reporter_name       text,
  created_at          timestamptz
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  perform public._require_staff();
  return query
    select
      r.id, r.content_type, r.content_id,
      case r.content_type
        when 'post' then fp.id when 'answer' then fa.post_id when 'comment' then fc.post_id
      end as post_id,
      r.reason, r.details,
      coalesce(case r.content_type
        when 'post'    then left(coalesce(fp.title->>'en', fp.title->>'ar', fp.title->>'ur', ''), 140)
        when 'answer'  then left(fa.body, 140)
        when 'comment' then left(fc.body, 140)
      end, '') as content_excerpt,
      case r.content_type
        when 'post' then pp.display_name when 'answer' then sp.display_name when 'comment' then pc.display_name
      end as content_author_name,
      rp.display_name as reporter_name,
      r.created_at
    from public.feed_reports r
    left join public.feed_posts      fp on r.content_type = 'post'    and fp.id = r.content_id
    left join public.feed_answers    fa on r.content_type = 'answer'  and fa.id = r.content_id
    left join public.feed_comments   fc on r.content_type = 'comment' and fc.id = r.content_id
    left join public.profiles        pp on pp.id = fp.user_id
    left join public.sheikh_profiles sp on sp.user_id = fa.sheikh_id
    left join public.profiles        pc on pc.id = fc.user_id
    left join public.profiles        rp on rp.id = r.reporter_id
    where r.status = 'open'
    order by r.created_at asc
    limit greatest(1, least(p_limit, 200));
end;
$$;

revoke all on function public.staff_list_feed_reports(int) from public;
grant execute on function public.staff_list_feed_reports(int) to authenticated;

-- ---- staff_moderate_feed_content (remove / restore / dismiss) ----------------
create or replace function public.staff_moderate_feed_content(
  p_content_type public.feed_content_type,
  p_content_id   uuid,
  p_action       text,            -- 'remove' | 'restore' | 'dismiss'
  p_notes        text default null
) returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_remove  boolean := p_action = 'remove';
  v_restore boolean := p_action = 'restore';
begin
  perform public._require_staff();
  if p_action not in ('remove', 'restore', 'dismiss') then
    raise exception 'invalid action' using errcode = '22023';
  end if;

  if p_content_type = 'comment' then
    if v_remove then
      update public.feed_comments
         set deleted_at = now(), deleted_by = auth.uid(), removed_reason = 'moderator'
       where id = p_content_id;
      update public.feed_attachments set deleted_at = now()
       where owner_type = 'comment' and owner_id = p_content_id and deleted_at is null;
    elsif v_restore then
      update public.feed_comments
         set deleted_at = null, deleted_by = null, removed_reason = null
       where id = p_content_id;
      update public.feed_attachments set deleted_at = null
       where owner_type = 'comment' and owner_id = p_content_id;
    end if;

  elsif p_content_type = 'answer' then
    if v_remove then
      update public.feed_answers
         set deleted_at = now(), deleted_by = auth.uid(), removed_reason = 'moderator'
       where id = p_content_id;
      update public.feed_attachments set deleted_at = now()
       where owner_type = 'answer' and owner_id = p_content_id and deleted_at is null;
    elsif v_restore then
      update public.feed_answers
         set deleted_at = null, deleted_by = null, removed_reason = null
       where id = p_content_id;
      update public.feed_attachments set deleted_at = null
       where owner_type = 'answer' and owner_id = p_content_id;
    end if;

  elsif p_content_type = 'post' then
    if v_remove then
      update public.feed_posts set is_public = false where id = p_content_id;
    elsif v_restore then
      update public.feed_posts set is_public = true where id = p_content_id;
    end if;
  end if;

  update public.feed_reports
     set status = case when p_action = 'dismiss'
           then 'dismissed'::public.feed_report_status
           else 'resolved'::public.feed_report_status end,
         resolver_id = auth.uid(),
         resolver_notes = nullif(trim(coalesce(p_notes, '')), ''),
         resolved_at = now()
   where content_type = p_content_type and content_id = p_content_id and status = 'open';

  perform public.audit('feed_content.moderated', null, p_content_id,
    jsonb_build_object('type', p_content_type, 'action', p_action));
end;
$$;

revoke all on function public.staff_moderate_feed_content(public.feed_content_type, uuid, text, text) from public;
grant execute on function public.staff_moderate_feed_content(public.feed_content_type, uuid, text, text) to authenticated;
