-- ============================================================================
-- Unread badges + read receipts for the unified messenger inbox
-- ============================================================================
-- Tracks a per-user, per-thread "last read" watermark so we can:
--   * show an unread-message count on every conversation row, and
--   * show a "Read" receipt on the sender's latest message once the
--     counterpart's watermark has advanced past it.
-- A single timestamp per (thread, user) keeps this lightweight: no per-message
-- receipt rows. Unread = messages from someone else, newer than my watermark.
-- ============================================================================

create table if not exists public.qa_thread_reads (
  thread_id    uuid not null references public.qa_threads(id) on delete cascade,
  user_id      uuid not null references public.profiles(id) on delete cascade,
  last_read_at timestamptz not null default now(),
  primary key (thread_id, user_id)
);

alter table public.qa_thread_reads enable row level security;

-- Users may see only their own read watermarks (writes go through the RPC).
drop policy if exists qa_thread_reads_select_own on public.qa_thread_reads;
create policy qa_thread_reads_select_own on public.qa_thread_reads
  for select using (user_id = auth.uid());

-- Mark a thread read up to "now" for the current user (participant only).
create or replace function public.qa_mark_read(p_thread uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.qa_can_view_thread(p_thread, auth.uid()) then
    raise exception 'permission denied';
  end if;
  insert into public.qa_thread_reads (thread_id, user_id, last_read_at)
  values (p_thread, auth.uid(), now())
  on conflict (thread_id, user_id)
  do update set last_read_at = greatest(public.qa_thread_reads.last_read_at, excluded.last_read_at);
end;
$$;
revoke all on function public.qa_mark_read(uuid) from public;
grant execute on function public.qa_mark_read(uuid) to authenticated;

-- ---- enrich the conversation-list RPCs with an unread count -----------------
-- (drop first: changing the return signature is not allowed via replace)

drop function if exists public.qa_my_threads();
create or replace function public.qa_my_threads()
returns table (
  id uuid, scope public.qa_scope, mosque_id uuid, sheikh_id uuid,
  title text, status public.qa_status, visibility public.qa_visibility,
  language public.app_locale, last_message_at timestamptz, created_at timestamptz,
  last_snippet text, last_is_answer boolean, last_attachment_type text,
  unread_count int
)
language sql
stable
security definer
set search_path = public
as $$
  select t.id, t.scope, t.mosque_id, t.sheikh_id, t.title, t.status, t.visibility,
         t.language, t.last_message_at, t.created_at,
         left(coalesce(lm.body, ''), 140) as last_snippet,
         coalesce(lm.is_answer, false) as last_is_answer,
         case when jsonb_array_length(coalesce(lm.attachments, '[]'::jsonb)) > 0
              then lm.attachments->0->>'type' end as last_attachment_type,
         (select count(*)::int from public.qa_messages um
            where um.thread_id = t.id and not um.is_system
              and um.sender_id is distinct from auth.uid()
              and um.created_at > coalesce(
                (select r.last_read_at from public.qa_thread_reads r
                   where r.thread_id = t.id and r.user_id = auth.uid()),
                '-infinity'::timestamptz)) as unread_count
  from public.qa_threads t
  left join lateral (
    select m.body, m.is_answer, m.attachments
    from public.qa_messages m
    where m.thread_id = t.id and not m.is_system
    order by m.created_at desc
    limit 1
  ) lm on true
  where t.asker_id = auth.uid()
  order by t.last_message_at desc;
$$;
revoke all on function public.qa_my_threads() from public;
grant execute on function public.qa_my_threads() to authenticated;

drop function if exists public.qa_mosque_inbox(uuid);
create or replace function public.qa_mosque_inbox(p_mosque uuid)
returns table (
  id uuid, asker_name text, assigned_to uuid, title text, status public.qa_status,
  language public.app_locale, last_message_at timestamptz, created_at timestamptz,
  last_snippet text, last_is_answer boolean, last_attachment_type text,
  unread_count int
)
language sql
stable
security definer
set search_path = public
as $$
  select t.id,
         case when t.is_anonymous then null else p.display_name end,
         t.assigned_to, t.title, t.status, t.language, t.last_message_at, t.created_at,
         left(coalesce(lm.body, ''), 140) as last_snippet,
         coalesce(lm.is_answer, false) as last_is_answer,
         case when jsonb_array_length(coalesce(lm.attachments, '[]'::jsonb)) > 0
              then lm.attachments->0->>'type' end as last_attachment_type,
         (select count(*)::int from public.qa_messages um
            where um.thread_id = t.id and not um.is_system
              and um.sender_id is distinct from auth.uid()
              and um.created_at > coalesce(
                (select r.last_read_at from public.qa_thread_reads r
                   where r.thread_id = t.id and r.user_id = auth.uid()),
                '-infinity'::timestamptz)) as unread_count
  from public.qa_threads t
  left join public.profiles p on p.id = t.asker_id
  left join lateral (
    select m.body, m.is_answer, m.attachments
    from public.qa_messages m
    where m.thread_id = t.id and not m.is_system
    order by m.created_at desc
    limit 1
  ) lm on true
  where t.scope = 'mosque' and t.mosque_id = p_mosque
    and public.has_mosque_permission(p_mosque, auth.uid(), 'questions.triage')
  order by
    case t.status when 'submitted' then 0 when 'assigned' then 1 when 'in_progress' then 2
                  when 'follow_up' then 3 else 4 end,
    t.last_message_at desc;
$$;
revoke all on function public.qa_mosque_inbox(uuid) from public;
grant execute on function public.qa_mosque_inbox(uuid) to authenticated;

drop function if exists public.qa_sheikh_inbox();
create or replace function public.qa_sheikh_inbox()
returns table (
  id uuid, asker_name text, title text, status public.qa_status,
  language public.app_locale, is_open_pool boolean,
  last_message_at timestamptz, created_at timestamptz,
  last_snippet text, last_is_answer boolean, last_attachment_type text,
  unread_count int
)
language sql
stable
security definer
set search_path = public
as $$
  select t.id,
         case when t.is_anonymous then null else p.display_name end,
         t.title, t.status, t.language,
         (t.sheikh_id is null) as is_open_pool,
         t.last_message_at, t.created_at,
         left(coalesce(lm.body, ''), 140) as last_snippet,
         coalesce(lm.is_answer, false) as last_is_answer,
         case when jsonb_array_length(coalesce(lm.attachments, '[]'::jsonb)) > 0
              then lm.attachments->0->>'type' end as last_attachment_type,
         (select count(*)::int from public.qa_messages um
            where um.thread_id = t.id and not um.is_system
              and um.sender_id is distinct from auth.uid()
              and um.created_at > coalesce(
                (select r.last_read_at from public.qa_thread_reads r
                   where r.thread_id = t.id and r.user_id = auth.uid()),
                '-infinity'::timestamptz)) as unread_count
  from public.qa_threads t
  left join public.profiles p on p.id = t.asker_id
  left join lateral (
    select m.body, m.is_answer, m.attachments
    from public.qa_messages m
    where m.thread_id = t.id and not m.is_system
    order by m.created_at desc
    limit 1
  ) lm on true
  where t.scope = 'independent'
    and public.qa_is_verified_sheikh(auth.uid())
    and (t.sheikh_id = auth.uid() or t.sheikh_id is null)
  order by (t.sheikh_id is null), t.last_message_at desc;
$$;
revoke all on function public.qa_sheikh_inbox() from public;
grant execute on function public.qa_sheikh_inbox() to authenticated;

-- ---- expose counterpart's read watermark on the thread detail --------------
drop function if exists public.qa_get_thread(uuid);
create or replace function public.qa_get_thread(p_thread uuid)
returns table (
  id uuid, scope public.qa_scope, mosque_id uuid, sheikh_id uuid, asker_id uuid,
  assigned_to uuid, title text, status public.qa_status, visibility public.qa_visibility,
  is_anonymous boolean, language public.app_locale, last_message_at timestamptz,
  created_at timestamptz, can_answer boolean, counterpart_read_at timestamptz
)
language sql
stable
security definer
set search_path = public
as $$
  select t.id, t.scope, t.mosque_id, t.sheikh_id, t.asker_id, t.assigned_to, t.title,
         t.status, t.visibility, t.is_anonymous, t.language, t.last_message_at, t.created_at,
         public.qa_can_answer_thread(t.id, auth.uid()),
         (select max(r.last_read_at) from public.qa_thread_reads r
            where r.thread_id = t.id and r.user_id <> auth.uid()) as counterpart_read_at
  from public.qa_threads t
  where t.id = p_thread and public.qa_can_view_thread(t.id, auth.uid());
$$;
revoke all on function public.qa_get_thread(uuid) from public;
grant execute on function public.qa_get_thread(uuid) to authenticated;
