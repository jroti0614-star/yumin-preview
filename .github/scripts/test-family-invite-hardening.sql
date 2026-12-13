-- 가족 연결 코드 강화 회귀 테스트 (2026-12-13)
--   2026-12-02-family-linked-accounts.sql → 2026-12-13-family-invite-hardening.sql 을 적용한 뒤 실행한다.
--   코드가 서버 함수로만 만들어지는지, 8자리인지, 만료·재사용·오답 제한·직접 insert 차단을 확인한다.

insert into auth.users (id) values
  ('33333333-3333-4333-8333-333333333333'),   -- 태블릿(주인 계정): family-a 의 엄마
  ('44444444-4444-4444-8444-444444444444'),   -- 아빠
  ('55555555-5555-4555-8555-555555555555'),   -- 같은 코드로 다시 연결할 계정
  ('66666666-6666-4666-8666-666666666666'),   -- 틀린 코드를 반복하는 계정
  ('77777777-7777-4777-8777-777777777777')    -- 만료된 코드를 넣어 볼 계정
on conflict do nothing;

insert into public.family_members (user_id, family_id, role, display_name)
values ('33333333-3333-4333-8333-333333333333', 'family-a', 'mom', '엄마')
on conflict (user_id, family_id) do nothing;

set role authenticated;

do $test$
declare
  r jsonb;
  c text;
  w text;
  i int;
begin
  -- ── 1) 태블릿: 서버가 8자리 코드를 만들어 준다 ──────────────────
  perform set_config('request.jwt.claim.sub', '33333333-3333-4333-8333-333333333333', false);
  r := public.byeol_create_invite('family-a');
  if not coalesce((r->>'ok')::boolean, false) then
    raise exception 'create_invite failed: %', r;
  end if;
  if (r->>'code') !~ '^[0-9]{8}$' then
    raise exception 'code is not 8 digits: %', r;
  end if;
  if (r->>'familyId') <> 'family-a' then
    raise exception 'wrong familyId: %', r;
  end if;
  c := r->>'code';

  -- ── 2) 아직 새 코드가 있으면 같은 코드를 다시 준다(코드를 쌓지 않는다) ──
  r := public.byeol_create_invite('family-a');
  if (r->>'code') is distinct from c then
    raise exception 'code changed inside the reuse window: %', r;
  end if;

  -- ── 3) 내가 속하지 않은 가족의 코드는 만들 수 없다 ─────────────────
  r := public.byeol_create_invite('family-z');
  if coalesce((r->>'ok')::boolean, true) or (r->>'reason') <> 'forbidden' then
    raise exception 'foreign family invite was not refused: %', r;
  end if;

  -- ── 4) 클라이언트의 직접 insert 는 막혀 있다 ────────────────────
  begin
    insert into public.family_invites (code, family_id, created_by)
    values ('12345678', 'family-a', '33333333-3333-4333-8333-333333333333');
    raise exception 'direct insert into family_invites unexpectedly succeeded';
  exception
    when insufficient_privilege then null;
  end;

  -- ── 5) 다른 계정(아빠)이 그 코드로 연결된다 ────────────────────
  perform set_config('request.jwt.claim.sub', '44444444-4444-4444-8444-444444444444', false);
  r := public.byeol_join_family(c, 'dad', '아빠');
  if not coalesce((r->>'ok')::boolean, false) then
    raise exception 'join with a fresh code failed: %', r;
  end if;
  if (r->>'familyId') <> 'family-a' or (r->>'role') <> 'dad' then
    raise exception 'unexpected join result: %', r;
  end if;

  -- ── 6) 만료 전이면 같은 코드를 한 번 더 쓸 수 있다(엄마·아빠 각자) ──
  perform set_config('request.jwt.claim.sub', '55555555-5555-4555-8555-555555555555', false);
  r := public.byeol_join_family(c, 'mom', '엄마');
  if not coalesce((r->>'ok')::boolean, false) then
    raise exception 'second join with the same code failed: %', r;
  end if;

  -- ── 7) 틀린 코드는 5번까지 세고 그다음 잠긴다 ──────────────────
  perform set_config('request.jwt.claim.sub', '66666666-6666-4666-8666-666666666666', false);
  w := case when c = '00000000' then '00000001' else '00000000' end;   -- 실제 코드와 절대 겹치지 않는 오답
  for i in 1..4 loop
    r := public.byeol_join_family(w, 'mom', '');
    if (r->>'reason') <> 'no-code' then
      raise exception 'attempt % should be no-code: %', i, r;
    end if;
  end loop;
  r := public.byeol_join_family(w, 'mom', '');
  if (r->>'reason') <> 'rate-limited' then
    raise exception '5th wrong attempt should lock the account: %', r;
  end if;
  r := public.byeol_join_family(c, 'mom', '');   -- 맞는 코드라도 잠긴 동안은 거부
  if (r->>'reason') <> 'rate-limited' then
    raise exception 'a locked account was allowed to join: %', r;
  end if;
end
$test$;

-- ── 8) 만료된 코드는 연결에 쓰이지 않는다 ─────────────────────────
reset role;
insert into public.family_invites (code, family_id, created_by, expires_at)
values ('77777770', 'family-a', '33333333-3333-4333-8333-333333333333', now() - interval '1 minute');

set role authenticated;
do $test$
declare r jsonb;
begin
  perform set_config('request.jwt.claim.sub', '77777777-7777-4777-8777-777777777777', false);
  r := public.byeol_join_family('77777770', 'mom', '');
  if coalesce((r->>'ok')::boolean, false) or (r->>'reason') <> 'no-code' then
    raise exception 'expired code was accepted: %', r;
  end if;
end
$test$;

reset role;
