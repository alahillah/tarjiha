-- Enrich the conversation-list RPCs with a last-message preview so the inbox
-- screens can share the same messenger-style list UI (snippet + answer flag +
-- first attachment type for "Photo / Voice note / File" hints).

-- Drop first because we are changing the return signature (Postgres won't allow
-- create-or-replace to change a function's OUT/return columns).
drop function if exists public.qa_my_threads();
create or replace function public.qa_my_threads()
returns table (
  id uuid, scope public.qa_scope, mosque_id uuid, sheikh_id uuid,
  title text, status public.qa_status, visibility public.qa_visibility,
  language public.app_locale, last_message_at timestamptz, created_at timestamptz,
  last_snippet text, last_is_answer boolean, last_attachment_type text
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
              then lm.attachments->0->>'type' end as last_attachment_type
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
  last_snippet text, last_is_answer boolean, last_attachment_type text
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
              then lm.attachments->0->>'type' end as last_attachment_type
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
  last_snippet text, last_is_answer boolean, last_attachment_type text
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
              then lm.attachments->0->>'type' end as last_attachment_type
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
