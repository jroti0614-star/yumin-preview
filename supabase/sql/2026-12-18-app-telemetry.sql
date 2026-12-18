-- 별별 탐험대 · 앱 텔레메트리 (클릭·오류·세션·핵심 흐름) — 2026-12-18
--   여러 번 실행해도 안전하다(if not exists / create or replace / drop policy if exists).
--
--   설계 원칙 (정준영 님 승인 · 2026-12-18)
--     · 공개 저장소(yumin-preview)에는 관리자 화면이나 읽기 키를 절대 올리지 않는다.
--     · 이 테이블은 로그인한 앱 사용자(authenticated)가 INSERT 만 할 수 있고,
--       SELECT / UPDATE / DELETE 정책은 만들지 않는다 — anon·authenticated 모두 한 줄도 읽지 못한다.
--     · 집계는 비공개 피클 미니앱(byeol-analytics) 백엔드가 서버 측 자격(Management API)으로만 조회한다.
--
--   기존 family_state · family_members 등의 테이블과 RLS 정책은 건드리지 않는다.

-- ── 1. 테이블 ─────────────────────────────────────────────────────────
create table if not exists public.app_telemetry (
  id bigserial primary key,
  created_at timestamptz not null default now(),
  family_id text,                       -- family_state.id 와 같은 값('family' 또는 계정 uid)
  user_id uuid,                         -- 로그인한 계정(auth.users.id)
  device_id text,                       -- 기기별 무작위 id(localStorage, 개인정보 아님)
  surface text not null check (surface in ('child', 'parent', 'android')),
  event_type text not null check (event_type in ('click', 'error', 'session', 'feature')),
  event_name text not null check (char_length(event_name) between 1 and 80),
  app_version text check (app_version is null or char_length(app_version) <= 32),
  web_build text check (web_build is null or char_length(web_build) <= 32),
  meta jsonb check (meta is null or pg_column_size(meta) <= 4096),
  check (device_id is null or char_length(device_id) <= 64)
);

-- ── 2. 인덱스 ─────────────────────────────────────────────────────────
create index if not exists app_telemetry_created_idx
  on public.app_telemetry (created_at desc);
create index if not exists app_telemetry_type_name_idx
  on public.app_telemetry (event_type, event_name);
create index if not exists app_telemetry_family_created_idx
  on public.app_telemetry (family_id, created_at desc);
create index if not exists app_telemetry_device_created_idx
  on public.app_telemetry (device_id, created_at desc);

-- ── 3. 권한 · RLS ─────────────────────────────────────────────────────
alter table public.app_telemetry enable row level security;

-- 기본 권한을 모두 회수하고 INSERT 만 authenticated 에게 허용한다.
revoke all on table public.app_telemetry from anon, authenticated, public;
revoke all on sequence public.app_telemetry_id_seq from anon, authenticated, public;
grant insert on table public.app_telemetry to authenticated;
grant usage, select on sequence public.app_telemetry_id_seq to authenticated;

-- INSERT 정책: 로그인한 계정만. user_id 를 보내면 반드시 자기 계정이어야 하고,
-- family_id 는 자기 가족 행 id 중 하나여야 한다(남의 기록에 끼어들지 못하게).
drop policy if exists app_telemetry_insert_authenticated on public.app_telemetry;
create policy app_telemetry_insert_authenticated on public.app_telemetry
  for insert to authenticated
  with check (
    auth.uid() is not null
    and (user_id is null or user_id = auth.uid())
    and (family_id is null or family_id in (select public.byeol_my_family_ids()))
  );

-- SELECT / UPDATE / DELETE 정책은 만들지 않는다 — 어떤 클라이언트 키로도 읽을 수 없다.
-- (service_role · Management API 는 RLS 를 우회하므로 비공개 미니앱 백엔드만 조회한다.)
