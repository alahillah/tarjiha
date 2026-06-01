-- Fix: sheikh_apply ON CONFLICT update assigned a CASE (text) expression to
-- verification_status (enum sheikh_status), raising:
--   column "verification_status" is of type sheikh_status but expression is of type text
-- Add an explicit ::public.sheikh_status cast on the CASE result.

create or replace function public.sheikh_apply(
  p_display_name text,
  p_bio          text,
  p_qualifications text,
  p_ijazah_url   text,
  p_madhhab      text,
  p_approach     text,
  p_affiliation  text,
  p_languages    public.app_locale[],
  p_regions      text[],
  p_topics       text[]
) returns public.sheikh_profiles
language plpgsql
security definer
set search_path = public
as $$
declare v_row public.sheikh_profiles;
begin
  if auth.uid() is null then raise exception 'auth required'; end if;
  if coalesce(trim(p_display_name), '') = '' then raise exception 'display_name required'; end if;

  insert into public.sheikh_profiles
    (user_id, display_name, bio, qualifications, ijazah_url, madhhab, approach,
     affiliation, languages, regions, topics, verification_status)
  values
    (auth.uid(), trim(p_display_name), nullif(trim(p_bio), ''),
     nullif(trim(p_qualifications), ''), nullif(trim(p_ijazah_url), ''),
     nullif(trim(p_madhhab), ''), nullif(trim(p_approach), ''),
     nullif(trim(p_affiliation), ''),
     coalesce(p_languages, array['en']::public.app_locale[]),
     coalesce(p_regions, '{}'), coalesce(p_topics, '{}'),
     'pending')
  on conflict (user_id) do update set
     display_name   = excluded.display_name,
     bio            = excluded.bio,
     qualifications = excluded.qualifications,
     ijazah_url     = excluded.ijazah_url,
     madhhab        = excluded.madhhab,
     approach       = excluded.approach,
     affiliation    = excluded.affiliation,
     languages      = excluded.languages,
     regions        = excluded.regions,
     topics         = excluded.topics,
     -- re-applying resets a rejected/suspended profile back to pending review
     verification_status = case
       when public.sheikh_profiles.verification_status = 'verified' then 'verified'
       else 'pending' end::public.sheikh_status,
     updated_at     = now()
  returning * into v_row;
  return v_row;
end;
$$;
revoke all on function public.sheikh_apply(text, text, text, text, text, text, text, public.app_locale[], text[], text[]) from public;
grant execute on function public.sheikh_apply(text, text, text, text, text, text, text, public.app_locale[], text[], text[]) to authenticated;
