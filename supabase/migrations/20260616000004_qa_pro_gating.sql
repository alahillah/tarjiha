-- ============================================================================
-- Pro gating for Ask the Imam (mosque track)
-- ============================================================================
-- Mosque-track answering/triage/publishing are Pro features. Add the questions.*
-- permissions to the Pro-gated set so has_mosque_permission() additionally
-- requires the mosque to be on a paid tier — mirroring events/announcements.
-- (Independent-sheikh answering is platform-verified, not mosque-plan gated.)
-- qa_ask already rejects mosque-scope questions for Free mosques directly.
-- ============================================================================

create or replace function public.is_pro_gated_permission(p_perm text)
returns boolean
language sql
immutable
as $$
  select p_perm = any (array[
    'team.invite', 'team.role', 'team.remove',
    'prayer.override',
    'events.write', 'events.delete',
    'announcements.write', 'announcements.delete',
    'branding.edit',
    'insights.read',
    'questions.answer', 'questions.triage', 'questions.publish', 'questions.moderate'
  ]::text[]);
$$;

revoke all on function public.is_pro_gated_permission(text) from public;
grant execute on function public.is_pro_gated_permission(text) to authenticated;
