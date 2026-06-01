-- Allow attachment-only messages (e.g. a voice note or image with no text),
-- matching real messenger behaviour. Previously qa_post_message hard-required
-- a non-empty body. Now require body OR at least one attachment.

create or replace function public.qa_post_message(
  p_thread      uuid,
  p_body        text,
  p_attachments jsonb,
  p_is_answer   boolean
) returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  t public.qa_threads;
  v_msg uuid;
  v_is_answerer boolean;
begin
  if coalesce(trim(p_body), '') = ''
     and coalesce(jsonb_array_length(coalesce(p_attachments, '[]'::jsonb)), 0) = 0 then
    raise exception 'message body or attachment required';
  end if;
  select * into t from public.qa_threads where id = p_thread;
  if not found then raise exception 'thread not found'; end if;

  if not public.qa_can_view_thread(p_thread, auth.uid()) then
    raise exception 'permission denied';
  end if;

  v_is_answerer := public.qa_can_answer_thread(p_thread, auth.uid());
  if coalesce(p_is_answer, false) and not v_is_answerer then
    raise exception 'permission denied: not an authorised answerer';
  end if;

  insert into public.qa_messages (thread_id, sender_id, body, attachments, is_answer)
  values (p_thread, auth.uid(), trim(coalesce(p_body, '')),
          coalesce(p_attachments, '[]'::jsonb), coalesce(p_is_answer, false))
  returning id into v_msg;

  update public.qa_threads
     set last_message_at = now(),
         status = case
           when coalesce(p_is_answer, false) then 'answered'::public.qa_status
           when auth.uid() = t.asker_id and t.status = 'answered' then 'follow_up'::public.qa_status
           when v_is_answerer and t.status in ('submitted','triaged','assigned') then 'in_progress'::public.qa_status
           else t.status
         end
   where id = p_thread;

  if auth.uid() = t.asker_id then
    perform public.qa_notify_user(
      t.assigned_to, t.mosque_id, 'qa_reply',
      jsonb_build_object('en','Follow-up reply','ar','رد متابعة','ur','جوابی پیغام'),
      jsonb_build_object('en', t.title, 'ar', t.title, 'ur', t.title),
      jsonb_build_object('thread_id', p_thread::text));
  else
    perform public.qa_notify_user(
      t.asker_id, t.mosque_id, 'qa_reply',
      jsonb_build_object('en','You have a reply','ar','لديك رد','ur','آپ کو جواب موصول ہوا'),
      jsonb_build_object('en', t.title, 'ar', t.title, 'ur', t.title),
      jsonb_build_object('thread_id', p_thread::text));
  end if;

  return v_msg;
end;
$$;
revoke all on function public.qa_post_message(uuid, text, jsonb, boolean) from public;
grant execute on function public.qa_post_message(uuid, text, jsonb, boolean) to authenticated;
