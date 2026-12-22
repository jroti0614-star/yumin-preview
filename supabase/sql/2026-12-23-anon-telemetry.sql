-- 별별 탐험대 · 비로그인 익명 방문 통계 (anon_telemetry) — 2026-12-23
--   여러 번 실행해도 안전하다(if not exists / create or replace / drop policy if exists).
--
--   설계 원칙 (2026-12-23)
--     · 로그인하지 않고 공개 웹(yumin-preview)을 둘러보는 방문만 센다.
--       로그인한 가족 사용자의 기록은 기존 app_telemetry 에만 남기고 여기에는 넣지 않는다.
--     · 저장하는 것: 페이지 이름(index/parent/privacy/terms/licenses), 이벤트 종류(pageview/click),
--       버튼 이름(허용 목록의 짧은 영문 키), 언어(ko/en), 기기 종류(android-app/mobile/tablet/desktop),
--       유입 도메인(호스트만), 브라우저 탭을 닫으면 사라지는 무작위 방문 번호(visit_id), 웹 빌드, 접속 시각.
--     · 저장하지 않는 것: IP 주소, 계정·이메일, 원본 User-Agent 문자열, 쿼리 파라미터·입력 원문,
--       기기에 남는 식별자(localStorage device_id 없음 — visit_id 는 sessionStorage 전용).
--     · 이 테이블은 anon 이 INSERT 만 할 수 있고, SELECT / UPDATE / DELETE 정책은 만들지 않는다
--       — anon·authenticated 모두 한 줄도 읽지 못한다.
--     · 집계는 비공개 피클 미니앱(byeol-analytics) 백엔드가 서버 측 자격(Management API)으로만 조회한다.
--
--   기존 app_telemetry · family_state · family_members 등의 테이블과 RLS 정책은 건드리지 않는다.

-- ── 1. 테이블 ─────────────────────────────────────────────────────────
create table if not exists public.anon_telemetry (
  id bigserial primary key,
  created_at timestamptz not null default now(),
  page text not null check (page in ('index', 'parent', 'privacy', 'terms', 'licenses')),
  event_type text not null check (event_type in ('pageview', 'click')),
  event_name text not null check (event_name ~ '^[a-z0-9_]{1,48}$'),
  lang text check (lang is null or lang in ('ko', 'en')),
  ua_kind text check (ua_kind is null or ua_kind in ('android-app', 'mobile', 'tablet', 'desktop')),
  ref_host text check (ref_host is null or ref_host ~ '^[a-z0-9.-]{1,64}$'),
  visit_id text check (visit_id is null or visit_id ~ '^[A-Za-z0-9_-]{8,40}$'),
  web_build text check (web_build is null or web_build ~ '^[0-9-]{1,32}$'),
  check (event_type <> 'pageview' or event_name = 'pageview')
);

comment on table public.anon_telemetry is
  '별별 탐험대 · 비로그인 익명 방문 통계 (anon INSERT 전용, SELECT/UPDATE/DELETE 정책 없음) — 2026-12-23';

-- ── 2. 인덱스 ─────────────────────────────────────────────────────────
create index if not exists anon_telemetry_created_idx
  on public.anon_telemetry (created_at desc);
create index if not exists anon_telemetry_type_page_idx
  on public.anon_telemetry (event_type, page);
create index if not exists anon_telemetry_visit_created_idx
  on public.anon_telemetry (visit_id, created_at desc);

-- ── 3. 권한 · RLS ─────────────────────────────────────────────────────
--   (이 프로젝트의 public 스키마 기본 권한은 새 테이블에 anon·authenticated 전체 권한을 주므로
--    아래처럼 모두 회수한 뒤 INSERT 만 다시 준다.)
alter table public.anon_telemetry enable row level security;

revoke all on table public.anon_telemetry from anon, authenticated, public;
revoke all on sequence public.anon_telemetry_id_seq from anon, authenticated, public;
grant insert on table public.anon_telemetry to anon;
grant usage, select on sequence public.anon_telemetry_id_seq to anon;

-- INSERT 정책: 로그인하지 않은 방문자(anon)만. 형식 검사는 위 check 제약이 맡는다.
drop policy if exists anon_telemetry_insert_anon on public.anon_telemetry;
create policy anon_telemetry_insert_anon on public.anon_telemetry
  for insert to anon
  with check (
    page in ('index', 'parent', 'privacy', 'terms', 'licenses')
    and event_type in ('pageview', 'click')
    and event_name ~ '^[a-z0-9_]{1,48}$'
  );

-- SELECT / UPDATE / DELETE 정책은 만들지 않는다 — 어떤 클라이언트 키로도 읽을 수 없다.
-- (service_role · Management API 는 RLS 를 우회하므로 비공개 미니앱 백엔드만 조회한다.)

-- ── 4. 한 방문 번호가 짧은 시간에 너무 많이 보내지 못하게 하는 안전장치 ──
--   같은 visit_id 로 10분에 120건을 넘기면 거부한다(정상 방문은 페이지 몇 개 + 클릭 몇 번 수준).
create or replace function public.anon_telemetry_rate_guard()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.visit_id is not null and (
    select count(*) from public.anon_telemetry
    where visit_id = new.visit_id
      and created_at > now() - interval '10 minutes'
  ) >= 120 then
    raise exception 'rate_limited' using errcode = '53400';
  end if;
  return new;
end;
$$;

revoke all on function public.anon_telemetry_rate_guard() from public, anon, authenticated;

drop trigger if exists anon_telemetry_rate_guard on public.anon_telemetry;
create trigger anon_telemetry_rate_guard
  before insert on public.anon_telemetry
  for each row execute function public.anon_telemetry_rate_guard();
