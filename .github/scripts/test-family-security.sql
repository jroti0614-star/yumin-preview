-- Runtime authorization regression tests. Run after family SQL is applied.
grant all on table public.family_state to authenticated;

insert into auth.users (id) values
  ('11111111-1111-4111-8111-111111111111'),
  ('22222222-2222-4222-8222-222222222222')
on conflict do nothing;

insert into public.family_members (user_id, family_id, role, display_name)
values ('11111111-1111-4111-8111-111111111111', 'family-a', 'mom', '엄마')
on conflict (user_id, family_id) do nothing;

-- Simulate a legacy permissive policy: the trigger must still reject cross-family writes.
create policy legacy_allow_all_test on public.family_state
  for all to authenticated using (true) with check (true);

set role authenticated;
set request.jwt.claim.sub = '11111111-1111-4111-8111-111111111111';

insert into public.family_state (id, settings)
values (
  'family-a',
  jsonb_build_object(
    'remoteCommand',
    jsonb_build_object(
      'id', 'valid-command-1',
      'kind', 'preset',
      'preset', 'meal',
      'createdAt', extract(epoch from now()) * 1000,
      'text', '밥 먹자',
      'emoji', '🍚'
    )
  )
);

do $$
begin
  begin
    insert into public.family_state (id, settings) values ('family-b', '{}'::jsonb);
    raise exception 'cross-family write unexpectedly succeeded';
  exception
    when insufficient_privilege then null;
  end;
end
$$;

do $test$
begin
  begin
    insert into public.family_state (id, settings)
    values (
      'family-a',
      jsonb_build_object(
        'remoteCommand',
        jsonb_build_object(
          'id', 'invalid-command-1',
          'kind', 'preset',
          'preset', 'arbitrary-native-action',
          'createdAt', extract(epoch from now()) * 1000,
          'text', 'not allowed'
        )
      )
    );
    raise exception 'unknown remote preset unexpectedly succeeded';
  exception
    when invalid_parameter_value then null;
  end;
end
$test$;

-- Valid tablet-reported acknowledgement is accepted.
update public.family_state
   set settings = settings || jsonb_build_object(
     'remoteCommandAck',
     jsonb_build_object(
       'id', 'valid-command-1',
       'status', 'shown',
       'at', extract(epoch from now()) * 1000
     )
   )
 where id = 'family-a';

-- Valid recent command history is accepted.
update public.family_state
   set settings = settings || jsonb_build_object(
     'remoteCommandHistory',
     jsonb_build_array(jsonb_build_object(
       'id', 'valid-command-1',
       'status', 'acknowledged',
       'at', extract(epoch from now()) * 1000,
       'createdAt', extract(epoch from now()) * 1000 - 2000,
       'kind', 'preset',
       'sender', '아빠',
       'text', '밥 먹자'
     ))
   )
 where id = 'family-a';

-- Invalid history state is rejected.
do $test$
begin
  begin
    update public.family_state
       set settings = settings || jsonb_build_object(
         'remoteCommandHistory',
         jsonb_build_array(jsonb_build_object(
           'id', 'valid-command-1',
           'status', 'pretend-executed',
           'at', extract(epoch from now()) * 1000,
           'createdAt', extract(epoch from now()) * 1000 - 2000,
           'kind', 'preset'
         ))
       )
     where id = 'family-a';
    raise exception 'invalid command history unexpectedly succeeded';
  exception
    when invalid_parameter_value then null;
  end;
end
$test$;

-- A malformed acknowledgement status is rejected.
do $test$
begin
  begin
    update public.family_state
       set settings = settings || jsonb_build_object(
         'remoteCommandAck',
         jsonb_build_object(
           'id', 'valid-command-1',
           'status', 'pretend-executed',
           'at', extract(epoch from now()) * 1000
         )
       )
     where id = 'family-a';
    raise exception 'invalid acknowledgement unexpectedly succeeded';
  exception
    when invalid_parameter_value then null;
  end;
end
$test$;

reset role;

-- ── 가족 연결 코드 강화(2026-12-13) ────────────────────────────────
--  워크플로 파일에는 workflows 권한이 필요한 관계로, 이 테스트 파일에서
--  마이그레이션을 두 번 적용(두 번째는 반복 실행 안전성 확인)하고 회귀 테스트를 돌린다.
\ir ../../supabase/sql/2026-12-13-family-invite-hardening.sql
\ir ../../supabase/sql/2026-12-13-family-invite-hardening.sql
\ir test-family-invite-hardening.sql
