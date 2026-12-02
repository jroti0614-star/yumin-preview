-- 별별 탐험대 v0.9.22 · 부모님 폰 '지금 화면 보기' (원격 화면 캡처)
-- Supabase SQL Editor에서 대상 프로젝트(bwdawpcdqqurfjtdnvux · byeol-family)를 확인한 뒤 실행하세요.
--
-- 흐름
--   1) 부모님 폰(parent.html)이 family_state.screen_req = {id, at} 를 PATCH 로 올린다.
--   2) 태블릿(앱)이 화면을 찍어 family_state.screen = {id, ok, image, at, ...} 를 PATCH 로 올린다.
--   3) 부모님 폰이 같은 id 의 screen 을 읽어 그림을 보여 준다.
--
-- · 이미지는 가로 720px JPEG(base64, 80KB 이하) — 한 장만 남기고 덮어쓴다(사진 보관함이 아니다).
-- · 읽기/쓰기 권한은 기존 가족 정책(member_select_state / member_update_state)을 그대로 쓴다.
--   (같은 가족 구성원이면 그 가족 행을 읽고 쓸 수 있다)

alter table public.family_state
  add column if not exists screen_req jsonb;
alter table public.family_state
  add column if not exists screen jsonb;
alter table public.family_state
  add column if not exists screen_updated_at bigint;

comment on column public.family_state.screen_req is
  '부모님 폰 화면 보기 요청 {id, at} — 태블릿이 읽고 처리한다';
comment on column public.family_state.screen is
  '태블릿 화면 캡처 결과 {id, ok, image(data:image/jpeg;base64,...), at, w, h, bytes, source}';
comment on column public.family_state.screen_updated_at is
  '화면 캡처 결과를 올린 시각(epoch ms)';

-- 오래된 요청이 남아 앱을 다시 켰을 때 찍히지 않도록, 요청 값은 태블릿이 직접 시각으로 거른다.
-- (2분이 지난 요청은 무시) — 잘못된 값이 들어와도 앱이 멈추지 않게 형태만 느슨히 확인한다.
alter table public.family_state
  drop constraint if exists family_state_screen_req_shape;
alter table public.family_state
  add constraint family_state_screen_req_shape check (
    screen_req is null
    or (jsonb_typeof(screen_req) = 'object'
        and jsonb_typeof(screen_req -> 'id') = 'string'
        and length(screen_req ->> 'id') between 1 and 60)
  );
