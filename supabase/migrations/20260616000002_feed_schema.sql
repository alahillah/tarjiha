-- ============================================================================
-- Feed Q&A — tables, indexes, RLS, Realtime
-- ============================================================================
-- A global Q&A feed where users post questions to verified Sheikhs.
-- Sheikhs answer (text or audio); answered posts are published to a public
-- feed. Users can comment on published posts and optionally keep answers
-- private.
--
-- All writes go through SECURITY DEFINER RPCs (see 20260616000003_feed_rpcs.sql);
-- tables expose SELECT via RLS only, matching the events/announcements pattern.
-- ============================================================================

-- ---- platform-verified sheikh identity --------------------------------------
create table public.sheikh_profiles (
  user_id                  uuid primary key references public.profiles(id) on delete cascade,
  display_name             text not null,
  specialization           jsonb not null default '{}'::jsonb,  -- {en, ar, ur}
  available_to_answer      boolean not null default true,
  pending_questions_count  int not null default 0,
  verification_status      public.sheikh_verification_status not null default 'pending',
  verified_by              uuid references auth.users(id) on delete set null,
  verified_at              timestamptz,
  created_at               timestamptz not null default now(),
  updated_at               timestamptz not null default now()
);

create index sheikh_profiles_verified_idx
  on public.sheikh_profiles (verification_status)
  where verification_status = 'verified';

create index sheikh_profiles_available_idx
  on public.sheikh_profiles (available_to_answer)
  where available_to_answer and verification_status = 'verified';

create trigger sheikh_profiles_set_updated_at
  before update on public.sheikh_profiles
  for each row execute function public.set_updated_at();

alter table public.sheikh_profiles enable row level security;

-- Verified sheikhs visible to all authenticated users
create policy "sheikh_profiles_select_verified"
  on public.sheikh_profiles for select to authenticated
  using (verification_status = 'verified');

-- Users can always see their own row
create policy "sheikh_profiles_select_own"
  on public.sheikh_profiles for select to authenticated
  using (user_id = auth.uid());

-- Staff can see all sheikhs (for verification queue)
create policy "sheikh_profiles_select_staff"
  on public.sheikh_profiles for select to authenticated
  using (public.is_staff(auth.uid()));

revoke insert, update, delete on public.sheikh_profiles from authenticated;

-- ---- taxonomy ---------------------------------------------------------------
create table public.feed_categories (
  id          uuid primary key default gen_random_uuid(),
  slug        text unique not null,
  name        jsonb not null,                    -- {en, ar, ur}
  sort_order  int not null default 0,
  created_at  timestamptz not null default now()
);

create index feed_categories_sort_idx on public.feed_categories (sort_order);

alter table public.feed_categories enable row level security;

create policy "feed_categories_select_authenticated"
  on public.feed_categories for select to authenticated
  using (true);

revoke insert, update, delete on public.feed_categories from authenticated;

-- ---- feed posts (one per question) -----------------------------------------
create table public.feed_posts (
  id                  uuid primary key default gen_random_uuid(),
  user_id             uuid not null references auth.users(id) on delete cascade,
  title               jsonb not null,              -- {en, ar, ur}
  body                jsonb not null default '{}'::jsonb,
  status              public.feed_post_status not null default 'pending_sheikh',
  is_public           boolean not null default true,
  assigned_sheikh_id  uuid references public.sheikh_profiles(user_id) on delete set null,
  category_id         uuid references public.feed_categories(id) on delete set null,
  language            public.app_locale not null default 'en',
  created_at          timestamptz not null default now(),
  answered_at         timestamptz,
  updated_at          timestamptz not null default now()
);

create index feed_posts_published_idx
  on public.feed_posts (created_at desc)
  where status = 'published';

create index feed_posts_user_idx
  on public.feed_posts (user_id, created_at desc);

create index feed_posts_sheikh_idx
  on public.feed_posts (assigned_sheikh_id, status)
  where assigned_sheikh_id is not null;

create index feed_posts_category_idx
  on public.feed_posts (category_id, created_at desc);

create index feed_posts_status_idx
  on public.feed_posts (status, created_at desc);

create trigger feed_posts_set_updated_at
  before update on public.feed_posts
  for each row execute function public.set_updated_at();

alter table public.feed_posts enable row level security;

-- Published + public posts visible to all
create policy "feed_posts_select_published"
  on public.feed_posts for select to authenticated
  using (status = 'published' and is_public);

-- Users see their own posts (any status)
create policy "feed_posts_select_own"
  on public.feed_posts for select to authenticated
  using (user_id = auth.uid());

-- Assigned sheikh sees their assigned posts
create policy "feed_posts_select_assigned_sheikh"
  on public.feed_posts for select to authenticated
  using (assigned_sheikh_id = auth.uid());

-- Unassigned pending posts visible to all verified sheikhs (shared pool)
create policy "feed_posts_select_pool"
  on public.feed_posts for select to authenticated
  using (
    assigned_sheikh_id is null
    and status = 'pending_sheikh'
    and exists (
      select 1 from public.sheikh_profiles sp
      where sp.user_id = auth.uid()
        and sp.verification_status = 'verified'
        and sp.available_to_answer
    )
  );

-- Staff sees everything
create policy "feed_posts_select_staff"
  on public.feed_posts for select to authenticated
  using (public.is_staff(auth.uid()));

revoke insert, update, delete on public.feed_posts from authenticated;

alter publication supabase_realtime add table public.feed_posts;

-- ---- sheikh answers ---------------------------------------------------------
create table public.feed_answers (
  id                  uuid primary key default gen_random_uuid(),
  post_id             uuid not null references public.feed_posts(id) on delete cascade,
  sheikh_id           uuid not null references public.sheikh_profiles(user_id) on delete cascade,
  body                text,
  audio_path          text,
  transcript          text,
  transcript_status   public.transcript_status,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  constraint feed_answers_one_per_post unique (post_id)
);

create index feed_answers_post_idx   on public.feed_answers (post_id);
create index feed_answers_sheikh_idx on public.feed_answers (sheikh_id, created_at desc);

create trigger feed_answers_set_updated_at
  before update on public.feed_answers
  for each row execute function public.set_updated_at();

alter table public.feed_answers enable row level security;

-- Answer visible if the parent post is visible (published+public)
create policy "feed_answers_select_published"
  on public.feed_answers for select to authenticated
  using (
    exists (
      select 1 from public.feed_posts fp
      where fp.id = feed_answers.post_id
        and fp.status = 'published' and fp.is_public
    )
  );

-- Post author can see the answer
create policy "feed_answers_select_post_author"
  on public.feed_answers for select to authenticated
  using (
    exists (
      select 1 from public.feed_posts fp
      where fp.id = feed_answers.post_id and fp.user_id = auth.uid()
    )
  );

-- Sheikh can see their own answers
create policy "feed_answers_select_own_sheikh"
  on public.feed_answers for select to authenticated
  using (sheikh_id = auth.uid());

-- Staff
create policy "feed_answers_select_staff"
  on public.feed_answers for select to authenticated
  using (public.is_staff(auth.uid()));

revoke insert, update, delete on public.feed_answers from authenticated;

alter publication supabase_realtime add table public.feed_answers;

-- ---- comments ---------------------------------------------------------------
create table public.feed_comments (
  id                  uuid primary key default gen_random_uuid(),
  post_id             uuid not null references public.feed_posts(id) on delete cascade,
  user_id             uuid not null references auth.users(id) on delete cascade,
  body                text not null,
  parent_comment_id   uuid references public.feed_comments(id) on delete cascade,
  created_at          timestamptz not null default now()
);

create index feed_comments_post_idx   on public.feed_comments (post_id, created_at asc);
create index feed_comments_user_idx   on public.feed_comments (user_id);
create index feed_comments_parent_idx
  on public.feed_comments (parent_comment_id)
  where parent_comment_id is not null;

alter table public.feed_comments enable row level security;

-- Comments visible only on published+public posts
create policy "feed_comments_select_public"
  on public.feed_comments for select to authenticated
  using (
    exists (
      select 1 from public.feed_posts fp
      where fp.id = feed_comments.post_id
        and fp.status = 'published' and fp.is_public
    )
  );

-- Post author sees comments on their own posts
create policy "feed_comments_select_post_author"
  on public.feed_comments for select to authenticated
  using (
    exists (
      select 1 from public.feed_posts fp
      where fp.id = feed_comments.post_id and fp.user_id = auth.uid()
    )
  );

-- Staff
create policy "feed_comments_select_staff"
  on public.feed_comments for select to authenticated
  using (public.is_staff(auth.uid()));

revoke insert, update, delete on public.feed_comments from authenticated;
