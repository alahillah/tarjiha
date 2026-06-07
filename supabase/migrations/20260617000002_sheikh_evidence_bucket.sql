-- ============================================================================
-- Sheikh application — private evidence bucket (proof documents)
-- ============================================================================
-- Mirrors the claim-evidence bucket (20260525000001_mosques.sql) plus the
-- staff-read policy (20260614000001_claim_evidence_staff_read.sql): the
-- uploader manages their own files; Tarjiha staff can read any file to review
-- a sheikh application. Path convention: sheikh-evidence/<uid>/<timestamp>.<ext>
-- ============================================================================

insert into storage.buckets (id, name, public)
values ('sheikh-evidence', 'sheikh-evidence', false)
on conflict (id) do nothing;

-- Uploader manages their own files (path prefixed by their uid).
create policy "sheikh_evidence_storage_insert_own"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'sheikh-evidence'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "sheikh_evidence_storage_select_own"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'sheikh-evidence'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "sheikh_evidence_storage_delete_own"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'sheikh-evidence'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- Staff can read any evidence file to review applications (policies are additive).
create policy "sheikh_evidence_storage_select_staff"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'sheikh-evidence'
    and public.is_staff(auth.uid())
  );
