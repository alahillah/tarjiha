-- Branding: logo + banner URLs on mosques, banner storage bucket, branding RPC.

alter table public.mosques
  add column if not exists logo_url text,
  add column if not exists banner_url text;

insert into storage.buckets (id, name, public)
values ('mosque-banners', 'mosque-banners', true)
on conflict (id) do nothing;

create policy "mosque_banners_storage_insert"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'mosque-banners'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "mosque_banners_storage_update_own"
  on storage.objects for update to authenticated
  using (
    bucket_id = 'mosque-banners'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "mosque_banners_storage_delete_own"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'mosque-banners'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create or replace function public.update_mosque_branding(
  p_mosque uuid,
  p_logo_url text default null,
  p_banner_url text default null,
  p_accent_color text default null,
  p_clear_logo boolean default false,
  p_clear_banner boolean default false,
  p_clear_accent boolean default false
) returns void
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_uid uuid := auth.uid();
  v_changed jsonb := '{}'::jsonb;
begin
  if v_uid is null then
    raise exception 'auth required' using errcode = '42501';
  end if;
  if not public.has_mosque_permission(p_mosque, v_uid, 'mosque.edit') then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_accent_color is not null and p_accent_color !~ '^#([0-9a-fA-F]{6})$' then
    raise exception 'accent_color must be #RRGGBB' using errcode = '22023';
  end if;

  update public.mosques
     set logo_url     = case when p_clear_logo then null
                             when p_logo_url is not null then p_logo_url
                             else logo_url end,
         banner_url   = case when p_clear_banner then null
                             when p_banner_url is not null then p_banner_url
                             else banner_url end,
         accent_color = case when p_clear_accent then null
                             when p_accent_color is not null then p_accent_color
                             else accent_color end
   where id = p_mosque;

  if p_logo_url is not null or p_clear_logo   then v_changed := v_changed || jsonb_build_object('logo_url', p_logo_url); end if;
  if p_banner_url is not null or p_clear_banner then v_changed := v_changed || jsonb_build_object('banner_url', p_banner_url); end if;
  if p_accent_color is not null or p_clear_accent then v_changed := v_changed || jsonb_build_object('accent_color', p_accent_color); end if;

  perform public.audit('mosque.branding.update', p_mosque, p_mosque, v_changed);
end;
$$;

grant execute on function public.update_mosque_branding(uuid, text, text, text, boolean, boolean, boolean) to authenticated;
