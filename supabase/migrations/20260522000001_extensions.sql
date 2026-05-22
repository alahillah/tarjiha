-- Tarjiha — 0001_extensions
-- Enable database extensions required across the platform.
--
-- postgis        : geo queries for nearby mosques (ST_DWithin, geography points)
-- uuid-ossp      : uuid_generate_v4() helper for primary keys
-- pgcrypto       : crypto primitives (gen_random_uuid is built-in on PG 13+, but
--                  pgcrypto is kept for hashing & secure random where useful)
-- citext         : case-insensitive text (used for emails, slugs)
-- pg_trgm        : trigram search (mosque name/address autocomplete)
-- pg_cron        : scheduled jobs (nightly prayer-schedule cache rebuild)
-- pg_net         : HTTP from Postgres (used by Edge Function triggers / webhooks)
--
-- All extensions live in the dedicated `extensions` schema (Supabase convention)
-- except pg_cron which must live in `pg_catalog` / `cron` schema per its design.

create schema if not exists extensions;

create extension if not exists "uuid-ossp" with schema extensions;
create extension if not exists pgcrypto    with schema extensions;
create extension if not exists citext      with schema extensions;
create extension if not exists pg_trgm     with schema extensions;
create extension if not exists postgis     with schema extensions;

-- pg_cron and pg_net are installed in their own schemas by Supabase's defaults.
create extension if not exists pg_cron;
create extension if not exists pg_net  with schema extensions;
