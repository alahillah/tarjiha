-- ============================================================================
-- Add a 'skipped' notification status for queue rows that had no recipients.
-- Previously the dispatcher marked zero-device sends as 'sent', inflating the
-- push_24h insight. 'skipped' is counted in neither push_24h nor push_failed.
-- ============================================================================

alter type notif_status add value if not exists 'skipped';
