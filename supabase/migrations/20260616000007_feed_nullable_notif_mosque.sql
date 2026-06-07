-- ============================================================================
-- Feed Q&A — allow notifications without a mosque
-- ============================================================================
-- Feed notifications (feed_answer, feed_question) are global, not mosque-scoped.
-- The notifications_queue.mosque_id column must be nullable to support them.
-- ============================================================================

alter table public.notifications_queue
  alter column mosque_id drop not null;

alter table public.notifications_queue
  drop constraint if exists notifications_queue_mosque_id_fkey;

alter table public.notifications_queue
  add constraint notifications_queue_mosque_id_fkey
  foreign key (mosque_id) references public.mosques(id) on delete cascade;
