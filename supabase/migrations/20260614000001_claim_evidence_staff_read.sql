-- ============================================================================
-- Allow staff to read claim-evidence storage objects
--
-- Bug: The pre-existing `claim_evidence_storage_select_own` policy only allows
-- the uploader (whose `auth.uid()` matches the first folder of the object path)
-- to read their own files. Staff members reviewing claims could not open the
-- uploaded evidence — `createSignedUrl` returned an RLS error and the mobile
-- staff page silently did nothing.
--
-- Fix: Add a second SELECT policy that grants read access to staff members
-- (identified via `public.is_staff(auth.uid())`). Policies are additive, so
-- this leaves the existing "uploader-can-read-own" path intact while unblocking
-- staff review.
-- ============================================================================

drop policy if exists "claim_evidence_storage_select_staff" on storage.objects;
create policy "claim_evidence_storage_select_staff"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'claim-evidence'
    and public.is_staff(auth.uid())
  );
