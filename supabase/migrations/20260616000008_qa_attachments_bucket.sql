-- Private Storage bucket for Ask-the-Imam chat attachments (voice notes, images, files).
-- Files are stored under "<thread_id>/<uuid>.<ext>"; access is gated by the same
-- participant rule used for the thread itself (qa_can_view_thread).

insert into storage.buckets (id, name, public)
values ('qa-attachments', 'qa-attachments', false)
on conflict (id) do nothing;

-- Safe access check: validate the first path segment is a uuid and the caller may
-- view that thread. SECURITY DEFINER so the storage policy can call qa_can_view_thread.
create or replace function public.qa_storage_can_access(p_name text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_first text;
  v_thread uuid;
begin
  if auth.uid() is null then return false; end if;
  v_first := (storage.foldername(p_name))[1];
  if v_first is null then return false; end if;
  -- reject non-uuid folder names without raising
  if v_first !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    return false;
  end if;
  v_thread := v_first::uuid;
  return public.qa_can_view_thread(v_thread, auth.uid());
end;
$$;
revoke all on function public.qa_storage_can_access(text) from public;
grant execute on function public.qa_storage_can_access(text) to authenticated;

drop policy if exists "qa_attachments_select" on storage.objects;
create policy "qa_attachments_select"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'qa-attachments'
    and public.qa_storage_can_access(name)
  );

drop policy if exists "qa_attachments_insert" on storage.objects;
create policy "qa_attachments_insert"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'qa-attachments'
    and public.qa_storage_can_access(name)
  );

drop policy if exists "qa_attachments_delete" on storage.objects;
create policy "qa_attachments_delete"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'qa-attachments'
    and owner = auth.uid()
  );
