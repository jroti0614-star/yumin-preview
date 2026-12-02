-- Minimal Supabase-like schema for migration syntax/DDL validation in CI.
create role anon nologin;
create role authenticated nologin;
create schema auth;
create table auth.users (id uuid primary key);
create or replace function auth.uid()
returns uuid
language sql stable
as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;

create table public.family_state (
  id text primary key,
  book jsonb not null default '{}'::jsonb,
  settings jsonb not null default '{}'::jsonb,
  book_updated_at bigint,
  settings_updated_at bigint,
  updated_at timestamptz
);

grant usage on schema auth to authenticated;
grant execute on function auth.uid() to authenticated;
