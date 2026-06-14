-- ============================================================================
-- Storage hardening — per-bucket file size caps + MIME allow-lists
-- ============================================================================
-- Defence-in-depth for the Supabase Free plan (1 GB storage / 10 GB egress).
-- The client now compresses images before upload, but client checks are
-- bypassable, so we also enforce hard limits on the buckets themselves. Sizes
-- are generous headroom above the compressed targets; MIME uses wildcards so we
-- reject junk (e.g. an HTML payload) without rejecting legit image/audio
-- subtypes. Idempotent: re-running just re-sets the same values.
-- ============================================================================

-- Feed images + short videos (public CDN). Image uploads are downscaled to
-- ~150–400 KB; the 50 MB ceiling exists only for the (still untranscoded) video
-- path and matches the Free-plan global per-file cap.
update storage.buckets
set file_size_limit = 52428800, -- 50 MB
    allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/quicktime']
where id = 'feed-media';

-- Sheikh audio answers (private).
update storage.buckets
set file_size_limit = 26214400, -- 25 MB
    allowed_mime_types = array['audio/m4a', 'audio/mp4', 'audio/aac', 'audio/mpeg', 'audio/webm']
where id = 'feed-audio';

-- Adhkar audio (public, admin-managed) — size cap only, formats left open.
update storage.buckets
set file_size_limit = 52428800 -- 50 MB
where id = 'adhkar-audio';

-- Mosque branding + gallery (public). All downscaled JPEGs post-compression.
update storage.buckets
set file_size_limit = 3145728, -- 3 MB
    allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp']
where id = 'mosque-banners';

update storage.buckets
set file_size_limit = 2097152, -- 2 MB
    allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp']
where id = 'mosque-logos';

update storage.buckets
set file_size_limit = 3145728, -- 3 MB
    allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp']
where id = 'mosque-photos';

-- Sheikh verification evidence (private) — photos or PDFs.
update storage.buckets
set file_size_limit = 10485760, -- 10 MB
    allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
where id = 'sheikh-evidence';
