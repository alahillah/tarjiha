-- ============================================================================
-- Feed Q&A — seed initial categories
-- ============================================================================

insert into public.feed_categories (slug, name, sort_order) values
  ('aqeedah', '{"en":"Aqeedah","ar":"العقيدة","ur":"عقیدہ"}'::jsonb, 1),
  ('fiqh',    '{"en":"Fiqh","ar":"الفقه","ur":"فقہ"}'::jsonb, 2),
  ('family',  '{"en":"Family","ar":"الأسرة","ur":"خاندان"}'::jsonb, 3),
  ('quran',   '{"en":"Quran & Tafsir","ar":"القرآن والتفسير","ur":"قرآن و تفسیر"}'::jsonb, 4),
  ('hadith',  '{"en":"Hadith","ar":"الحديث","ur":"حدیث"}'::jsonb, 5),
  ('general', '{"en":"General","ar":"عام","ur":"عمومی"}'::jsonb, 6)
on conflict (slug) do nothing;
