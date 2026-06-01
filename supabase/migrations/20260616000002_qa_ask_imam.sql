-- ============================================================================
-- Ask the Imam — data layer (tables, RBAC, RLS)
-- ============================================================================
-- A messaging + answered-question knowledge base where users put religious
-- questions to either (a) a verified mosque's imam/staff or (b) a platform-
-- verified INDEPENDENT sheikh. Generally-useful answers are published
-- (anonymized) into a searchable knowledge base so future askers get instant
-- answers without waiting for a human.
--
-- Trust model:
--   * mosque track     -> answerer is mosque staff; gated by has_mosque_permission
--                         + is_mosque_claim_verified (reuses existing machinery).
--   * independent track-> answerer is a platform-verified sheikh (sheikh_profiles
--                         vetted by Tarjiha staff via is_staff()).
-- Madhhab is OPTIONAL everywhere: never required, never auto-assigned, never
-- guessed. Blank madhhab => show credentials/approach, no label.
--
-- All writes go through SECURITY DEFINER RPCs (see 20260616000003_qa_rpcs.sql);
-- tables expose SELECT via RLS only, matching the events/announcements pattern.
-- ============================================================================

-- ---- enums ------------------------------------------------------------------
create type public.qa_status as enum (
  'draft', 'submitted', 'triaged', 'assigned', 'in_progress',
  'answered', 'follow_up', 'closed', 'declined', 'escalated', 'resolved_by_kb'
);
create type public.qa_visibility   as enum ('private', 'public_candidate', 'published');
create type public.qa_scope        as enum ('mosque', 'independent');
create type public.sheikh_status   as enum ('pending', 'verified', 'suspended', 'rejected');
create type public.qa_report_target as enum ('thread', 'message', 'knowledge');

-- ---- platform-verified independent sheikh identity --------------------------
create table public.sheikh_profiles (
  user_id            uuid primary key references public.profiles(id) on delete cascade,
  display_name       text not null,
  bio                text,
  qualifications     text,                         -- free-text credentials
  ijazah_url         text,                         -- evidence for staff verification
  madhhab            text,                         -- OPTIONAL, self-declared only
  approach           text,                         -- OPTIONAL free-text (shown when madhhab is null)
  affiliation        text,                         -- OPTIONAL (shown when madhhab+approach null)
  languages          public.app_locale[] not null default array['en']::public.app_locale[],
  regions            text[]  not null default '{}',
  topics             text[]  not null default '{}',
  accepting_questions boolean not null default true,
  verification_status public.sheikh_status not null default 'pending',
  verified_by        uuid references auth.users(id) on delete set null,
  verified_at        timestamptz,
  review_notes       text,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);

create index sheikh_profiles_verified_idx
  on public.sheikh_profiles (verification_status)
  where verification_status = 'verified';

-- ---- taxonomy ---------------------------------------------------------------
create table public.qa_categories (
  id        uuid primary key default gen_random_uuid(),
  mosque_id uuid references public.mosques(id) on delete cascade,  -- null = global
  slug      text not null,
  name      jsonb not null default '{}'::jsonb,                    -- {en, ar, ur}
  sort      int not null default 0,
  created_at timestamptz not null default now(),
  unique (mosque_id, slug)
);

-- ---- threads (one per question conversation) --------------------------------
create table public.qa_threads (
  id             uuid primary key default gen_random_uuid(),
  scope          public.qa_scope not null,
  mosque_id      uuid references public.mosques(id) on delete cascade,
  sheikh_id      uuid references public.profiles(id) on delete set null,
  asker_id       uuid not null references public.profiles(id) on delete cascade,
  assigned_to    uuid references public.profiles(id) on delete set null,
  category_id    uuid references public.qa_categories(id) on delete set null,
  language       public.app_locale not null default 'en',
  title          text not null,
  status         public.qa_status not null default 'submitted',
  visibility     public.qa_visibility not null default 'private',
  is_anonymous   boolean not null default false,
  last_message_at timestamptz not null default now(),
  created_at     timestamptz not null default now(),
  closed_at      timestamptz,
  -- exactly one anchor: a mosque OR a specific independent sheikh slot
  constraint qa_threads_anchor_chk check (
    (case when mosque_id is not null then 1 else 0 end) +
    (case when scope = 'independent' then 1 else 0 end) = 1
  )
);

create index qa_threads_mosque_inbox_idx on public.qa_threads (mosque_id, status, assigned_to);
create index qa_threads_sheikh_idx       on public.qa_threads (sheikh_id, status);
create index qa_threads_asker_idx        on public.qa_threads (asker_id, last_message_at desc);
create index qa_threads_pool_idx
  on public.qa_threads (scope, status)
  where scope = 'independent' and sheikh_id is null;

-- ---- messages ---------------------------------------------------------------
create table public.qa_messages (
  id          uuid primary key default gen_random_uuid(),
  thread_id   uuid not null references public.qa_threads(id) on delete cascade,
  sender_id   uuid references public.profiles(id) on delete set null,
  body        text not null,
  attachments jsonb not null default '[]'::jsonb,
  is_answer   boolean not null default false,
  is_system   boolean not null default false,
  edited_at   timestamptz,
  created_at  timestamptz not null default now()
);

create index qa_messages_thread_idx on public.qa_messages (thread_id, created_at);

-- ---- published knowledge base (anonymized canonical Q&A) ---------------------
create table public.qa_knowledge (
  id               uuid primary key default gen_random_uuid(),
  source           public.qa_scope not null,
  mosque_id        uuid references public.mosques(id) on delete set null,  -- null = global
  sheikh_id        uuid references public.profiles(id) on delete set null,
  source_thread_id uuid references public.qa_threads(id) on delete set null,
  category_id      uuid references public.qa_categories(id) on delete set null,
  question         text not null,
  answer           text not null,
  madhhab          text,                                  -- OPTIONAL
  language         public.app_locale not null default 'en',
  visibility       public.qa_visibility not null default 'published',
  search_vector    tsvector,
  view_count       int not null default 0,
  helpful_count    int not null default 0,
  not_helpful_count int not null default 0,
  published_by     uuid references auth.users(id) on delete set null,
  published_at     timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create index qa_knowledge_fts_idx   on public.qa_knowledge using gin (search_vector);
create index qa_knowledge_trgm_idx  on public.qa_knowledge using gin (question extensions.gin_trgm_ops);
create index qa_knowledge_mosque_idx on public.qa_knowledge (mosque_id, published_at desc);

-- search_vector maintenance (use 'simple' config: no stemming, works for en/ar/ur
-- and complements the pg_trgm fuzzy index)
create or replace function public.qa_knowledge_tsvector()
returns trigger
language plpgsql
as $$
begin
  new.search_vector :=
    setweight(to_tsvector('simple', coalesce(new.question, '')), 'A') ||
    setweight(to_tsvector('simple', coalesce(new.answer,   '')), 'B');
  return new;
end;
$$;

create trigger qa_knowledge_tsvector_trg
  before insert or update of question, answer on public.qa_knowledge
  for each row execute function public.qa_knowledge_tsvector();

-- ---- duplicate / canonical links --------------------------------------------
create table public.qa_question_links (
  question_id  uuid not null references public.qa_threads(id) on delete cascade,
  canonical_id uuid not null references public.qa_knowledge(id) on delete cascade,
  kind         text not null default 'duplicate',
  created_at   timestamptz not null default now(),
  primary key (question_id, canonical_id)
);

-- ---- reports & feedback -----------------------------------------------------
create table public.qa_reports (
  id          uuid primary key default gen_random_uuid(),
  target_type public.qa_report_target not null,
  target_id   uuid not null,
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  reason      text not null,
  status      text not null default 'open' check (status in ('open', 'resolved', 'dismissed')),
  created_at  timestamptz not null default now()
);

create index qa_reports_open_idx on public.qa_reports (status, created_at) where status = 'open';

create table public.qa_feedback (
  knowledge_id uuid not null references public.qa_knowledge(id) on delete cascade,
  user_id      uuid not null references public.profiles(id) on delete cascade,
  helpful      boolean not null,
  created_at   timestamptz not null default now(),
  primary key (knowledge_id, user_id)
);

-- ============================================================================
-- RBAC: add the `imam` role and questions.* permissions
-- ============================================================================
-- Recreates role_permissions() to (1) grant questions.* to existing roles and
-- (2) add the new imam branch. (Safe: 'imam' was committed in 20260616000001.)
--   questions.answer   -> owner, admin, imam
--   questions.triage   -> owner, admin, moderator
--   questions.publish  -> owner, admin, imam
--   questions.moderate -> owner, admin, moderator
-- (questions.ask is implicit for any authenticated user; gated by quota.)
create or replace function public.role_permissions(p_role public.mosque_role)
returns text[]
language sql
stable
as $$
  select case p_role
    when 'owner' then array[
      'mosque.edit', 'mosque.delete', 'mosque.transfer',
      'billing.read', 'billing.manage',
      'team.read', 'team.invite', 'team.role', 'team.remove',
      'members.read', 'members.remove',
      'prayer.edit', 'prayer.override',
      'events.read', 'events.write', 'events.delete',
      'announcements.read', 'announcements.write', 'announcements.delete',
      'flags.resolve', 'branding.edit', 'insights.read',
      'questions.answer', 'questions.triage', 'questions.publish', 'questions.moderate'
    ]
    when 'admin' then array[
      'mosque.edit',
      'team.read', 'team.invite', 'team.role', 'team.remove',
      'members.read', 'members.remove',
      'prayer.edit', 'prayer.override',
      'events.read', 'events.write', 'events.delete',
      'announcements.read', 'announcements.write', 'announcements.delete',
      'flags.resolve', 'branding.edit', 'insights.read',
      'questions.answer', 'questions.triage', 'questions.publish', 'questions.moderate'
    ]
    when 'moderator' then array[
      'team.read',
      'members.read', 'members.remove',
      'events.read', 'events.write', 'events.delete',
      'announcements.read', 'announcements.write', 'announcements.delete',
      'flags.resolve', 'insights.read',
      'questions.triage', 'questions.moderate'
    ]
    when 'muezzin' then array[
      'team.read',
      'prayer.edit', 'prayer.override'
    ]
    when 'content_editor' then array[
      'team.read',
      'events.read', 'events.write',
      'announcements.read', 'announcements.write'
    ]
    when 'imam' then array[
      'team.read',
      'questions.answer', 'questions.triage', 'questions.publish'
    ]
  end;
$$;

revoke all on function public.role_permissions(public.mosque_role) from public;
grant execute on function public.role_permissions(public.mosque_role) to authenticated;

-- ============================================================================
-- notifications_queue: allow null mosque_id for independent-sheikh QA replies
-- (audience='user' is resolved by target_user_id and never needs a mosque).
-- ============================================================================
alter table public.notifications_queue alter column mosque_id drop not null;

-- ============================================================================
-- Visibility helpers (SECURITY DEFINER so policies can see staff/sheikh rows)
-- ============================================================================
create or replace function public.qa_is_verified_sheikh(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.sheikh_profiles s
    where s.user_id = p_user and s.verification_status = 'verified'
  );
$$;
revoke all on function public.qa_is_verified_sheikh(uuid) from public;
grant execute on function public.qa_is_verified_sheikh(uuid) to authenticated;

-- Can p_user view this thread? asker, assigned answerer, mosque staff with
-- questions perm, the targeted sheikh, or (open independent pool) any verified
-- sheikh. Staff (platform) can always view.
create or replace function public.qa_can_view_thread(p_thread uuid, p_user uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare t public.qa_threads;
begin
  select * into t from public.qa_threads where id = p_thread;
  if not found then return false; end if;
  if t.asker_id = p_user then return true; end if;
  if t.assigned_to = p_user then return true; end if;
  if public.is_staff(p_user) then return true; end if;
  if t.scope = 'mosque' and t.mosque_id is not null
     and public.has_mosque_permission(t.mosque_id, p_user, 'questions.triage') then
    return true;
  end if;
  if t.scope = 'independent' then
    if t.sheikh_id = p_user then return true; end if;
    if t.sheikh_id is null and public.qa_is_verified_sheikh(p_user) then
      return true;  -- open pool: claimable by any verified sheikh
    end if;
  end if;
  return false;
end;
$$;
revoke all on function public.qa_can_view_thread(uuid, uuid) from public;
grant execute on function public.qa_can_view_thread(uuid, uuid) to authenticated;

-- Can p_user post an authoritative answer on this thread?
create or replace function public.qa_can_answer_thread(p_thread uuid, p_user uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare t public.qa_threads;
begin
  select * into t from public.qa_threads where id = p_thread;
  if not found then return false; end if;
  if t.scope = 'mosque' then
    return t.mosque_id is not null
       and public.has_mosque_permission(t.mosque_id, p_user, 'questions.answer')
       and public.is_mosque_claim_verified(t.mosque_id);
  else
    return public.qa_is_verified_sheikh(p_user)
       and (t.sheikh_id is null or t.sheikh_id = p_user);
  end if;
end;
$$;
revoke all on function public.qa_can_answer_thread(uuid, uuid) from public;
grant execute on function public.qa_can_answer_thread(uuid, uuid) to authenticated;

-- ============================================================================
-- RLS — SELECT only (all writes via SECURITY DEFINER RPCs)
-- ============================================================================
alter table public.sheikh_profiles    enable row level security;
alter table public.qa_categories      enable row level security;
alter table public.qa_threads         enable row level security;
alter table public.qa_messages        enable row level security;
alter table public.qa_knowledge       enable row level security;
alter table public.qa_question_links  enable row level security;
alter table public.qa_reports         enable row level security;
alter table public.qa_feedback        enable row level security;

revoke insert, update, delete on
  public.sheikh_profiles, public.qa_categories, public.qa_threads,
  public.qa_messages, public.qa_knowledge, public.qa_question_links,
  public.qa_reports, public.qa_feedback
from authenticated;

-- sheikh_profiles: verified are public (directory); own row; staff see all.
create policy "sheikh_profiles_select"
  on public.sheikh_profiles for select to authenticated
  using (
    verification_status = 'verified'
    or user_id = auth.uid()
    or public.is_staff(auth.uid())
  );

-- categories: readable by all authenticated users.
create policy "qa_categories_select"
  on public.qa_categories for select to authenticated
  using (true);

-- threads: participants / staff (via helper).
create policy "qa_threads_select"
  on public.qa_threads for select to authenticated
  using (public.qa_can_view_thread(id, auth.uid()));

-- messages: participants of the parent thread.
create policy "qa_messages_select"
  on public.qa_messages for select to authenticated
  using (public.qa_can_view_thread(thread_id, auth.uid()));

-- knowledge: published is world-readable; drafts to publishers + staff.
create policy "qa_knowledge_select"
  on public.qa_knowledge for select to authenticated
  using (
    visibility = 'published'
    or public.is_staff(auth.uid())
    or (mosque_id is not null
        and public.has_mosque_permission(mosque_id, auth.uid(), 'questions.publish'))
    or sheikh_id = auth.uid()
  );

-- links follow published knowledge (simplest: readable by all authenticated).
create policy "qa_question_links_select"
  on public.qa_question_links for select to authenticated
  using (true);

-- reports: reporter sees own; moderators (any mosque) + staff see for triage.
create policy "qa_reports_select"
  on public.qa_reports for select to authenticated
  using (reporter_id = auth.uid() or public.is_staff(auth.uid()));

-- feedback: own rows.
create policy "qa_feedback_select"
  on public.qa_feedback for select to authenticated
  using (user_id = auth.uid());
