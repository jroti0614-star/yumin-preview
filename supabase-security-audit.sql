-- 별별 탐험대 Supabase 보안 점검용 읽기 전용 SQL
-- Supabase Dashboard > SQL Editor에서 실행하고 결과를 보관해 주세요.
-- 이 스크립트는 SELECT만 실행하며 데이터/정책/함수를 변경하지 않습니다.

-- 1) family_state 테이블의 RLS 활성화 여부
select
  n.nspname as schema_name,
  c.relname as table_name,
  c.relrowsecurity as rls_enabled,
  c.relforcerowsecurity as force_rls
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public'
  and c.relname = 'family_state';

-- 2) family_state에 적용된 모든 RLS 정책
select
  schemaname,
  tablename,
  policyname,
  permissive,
  roles,
  cmd,
  qual as using_expression,
  with_check
from pg_policies
where schemaname = 'public'
  and tablename = 'family_state'
order by policyname;

-- 3) family_state 테이블 권한 부여 현황
select
  grantee,
  privilege_type,
  is_grantable
from information_schema.role_table_grants
where table_schema = 'public'
  and table_name = 'family_state'
order by grantee, privilege_type;

-- 4) byeol_my_family RPC 함수 정의와 SECURITY DEFINER 여부
select
  n.nspname as schema_name,
  p.proname as function_name,
  pg_get_function_identity_arguments(p.oid) as arguments,
  p.prosecdef as security_definer,
  p.proconfig as function_settings,
  pg_get_functiondef(p.oid) as function_definition
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname = 'byeol_my_family';

-- 5) byeol_my_family 함수 실행 권한
select
  routine_schema,
  routine_name,
  grantee,
  privilege_type
from information_schema.routine_privileges
where routine_schema = 'public'
  and routine_name = 'byeol_my_family'
order by grantee, privilege_type;
