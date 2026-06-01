-- ============================================================================
-- Ask the Imam — enum additions (must commit before being referenced)
-- ============================================================================
-- New enum VALUES on pre-existing enums must be added in their own migration
-- (transaction) before any later migration references them, otherwise Postgres
-- raises "unsafe use of new value of enum type".
--   * mosque_role  += 'imam'           (a mosque staff member who answers questions)
--   * notif_kind   += 'qa_reply'       (an asker received a reply)
--   * notif_kind   += 'qa_new_question'(an answerer received a new question)
-- ============================================================================

alter type public.mosque_role add value if not exists 'imam';
alter type public.notif_kind  add value if not exists 'qa_reply';
alter type public.notif_kind  add value if not exists 'qa_new_question';
