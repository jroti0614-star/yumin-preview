-- 별별 탐험대 · 가족 연결 코드 보안 강화 (2026-12-13)
--   supabase/sql/2026-12-02-family-linked-accounts.sql 을 먼저 실행한 뒤 이 파일을 실행한다.
--   여러 번 실행해도 안전하다(제약은 찾아서 지우고 다시 걸고, 함수는 replace, 정책은 if exists).
--
--   고치는 것
--     1) 코드를 8자리로 늘리고, 코드는 서버 함수(byeol_create_invite)만 만들게 한다.
--        · 클라이언트의 직접 insert 를 막는다(정책 제거 + 권한 회수). 직접 insert 가 되면
--          이미 있는 코드와 부딪힐 때 오는 409 로 다른 가족의 코드가 있는지 알아낼 수 있었다.
--        · 6자리는 무작위 대입 공간이 좁았다. 새 코드는 8자리(1억 가지)다.
--     2) 새 코드의 수명은 15분이다(expires_at). 같은 가족에 아직 새 코드가 있으면 새로 만들지 않고
--        그 코드를 돌려주고, 새로 만들 때는 지난 코드를 지워 한 가족에 유효한 코드를 하나만 둔다.
--     3) 연결 함수(byeol_join_family)는 계정당 15분에 5번 틀리면 잠시 막는 규칙을 그대로 두고,
--        8자리 코드도 받도록 형식만 확인한다. 한 코드는 15분 안에서 엄마·아빠가 각자 한 번씩
--        쓸 수 있다(바로 지우지 않는다 — 태블릿 안내가 두 사람에게 같은 코드를 보여 준다).
--     4) 기존 6자리 코드는 만료(최대 15분)까지 그대로 동작한다.
--
--   배포 순서: ① 이 SQL 실행 → ② 웹(sync.js · parent.html) 배포.
--   ①과 ② 사이에는 태블릿에서 새 코드 만들기만 잠시 안 된다(이미 연결된 부모 폰은 영향 없음).

-- ── 0. 예전에 만든 DB여도 이 파일 하나로 끝나게 보정 ─────────────────
--    (2026-12-02 파일을 다시 실행한 적이 없어도 아래 함수들이 그대로 돌아가게)
alter table public.family_invites
  add column if not exists expires_at timestamptz not null default (now() + interval '15 minutes');

create table if not exists public.family_invite_attempts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  window_started_at timestamptz not null default now(),
  attempts integer not null default 0 check (attempts between 0 and 5),
  blocked_until timestamptz
);
alter table public.family_invite_attempts
  add column if not exists window_started_at timestamptz not null default now();
alter table public.family_invite_attempts
  add column if not exists attempts integer not null default 0;
alter table public.family_invite_attempts
  add column if not exists blocked_until timestamptz;

alter table public.family_invites enable row level security;
alter table public.family_invite_attempts enable row level security;
-- 실패 기록은 클라이언트가 읽지도 쓰지도 못한다 — 아래 security definer 함수만 만진다.
revoke all on table public.family_invite_attempts from anon, authenticated;

-- ── 1. 코드 형식: 6~8자리 숫자 (기존 6자리 코드 + 새 8자리 코드) ────────
--    예전 제약은 자동 생성 이름(family_invites_code_check)일 수 있어,
--    code 를 검사하는 CHECK 제약을 찾아 모두 지우고 새 이름으로 다시 건다.
do $$
declare
  v_names text[];
  v_name  text;
begin
  select array_agg(conname) into v_names
    from pg_constraint
   where conrelid = 'public.family_invites'::regclass
     and contype = 'c'
     and pg_get_constraintdef(oid) ~ '\mcode\M';
  if v_names is not null then
    foreach v_name in array v_names loop
      execute format('alter table public.family_invites drop constraint %I', v_name);
    end loop;
  end if;
end;
$$;

-- 형식이 깨진 옛 행(있다면)은 어차피 연결에 쓸 수 없으므로 지우고 제약을 건다.
delete from public.family_invites where code !~ '^[0-9]{6,8}$';

alter table public.family_invites
  add constraint family_invites_code_format_check check (code ~ '^[0-9]{6,8}$');

-- ── 2. 클라이언트의 직접 insert 를 막는다 ────────────────────────────
drop policy if exists invite_write on public.family_invites;
revoke insert, update on table public.family_invites from anon, authenticated;
-- invite_read · invite_delete 정책과 select·delete 권한은 그대로 둔다:
--   태블릿이 코드를 읽어 보여 주고, '연결 끊기'에서 지운다.

-- ── 3. 코드 만들기 (서버가 무작위 8자리를 만든다) ─────────────────────
--  byeol_create_invite(p_family_id)
--   · p_family_id 를 비우면 내 가족(연결된 가족 → 주인 계정이면 'family' → 아니면 내 uid)
--   · 내가 쓸 수 있는 가족(byeol_my_family_ids)이 아니면 거부한다.
--   · 아직 새 코드(8분 이내에 만든 것)가 있으면 그대로 돌려주고, 없으면 지난 코드를 지우고 새로 만든다.
create or replace function public.byeol_create_invite(p_family_id text default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid      uuid := auth.uid();
  v_family   text := nullif(btrim(coalesce(p_family_id, '')), '');
  v_code     text;
  v_expires  timestamptz;
  v_tries    int := 0;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'reason', 'no-auth');
  end if;

  if v_family is null then
    select m.family_id into v_family
      from public.family_members m
     where m.user_id = v_uid
     order by m.created_at desc
     limit 1;
  end if;
  if v_family is null then
    if v_uid = 'fff6a68c-2ee3-40d1-8ace-1c29d6e200a2'::uuid then
      v_family := 'family';
    else
      v_family := v_uid::text;
    end if;
  end if;

  if v_family not in (select public.byeol_my_family_ids()) then
    return jsonb_build_object('ok', false, 'reason', 'forbidden');
  end if;

  -- 아직 화면에 보여 줄 만한 코드가 있으면 그대로 쓴다(같은 가족에 코드를 쌓지 않는다).
  select i.code, i.expires_at into v_code, v_expires
    from public.family_invites i
   where i.family_id = v_family
     and i.expires_at > now()
     and i.created_at > now() - interval '8 minutes'
   order by i.created_at desc
   limit 1;
  if v_code is not null then
    return jsonb_build_object('ok', true, 'code', v_code, 'familyId', v_family, 'expiresAt', v_expires);
  end if;

  delete from public.family_invites where family_id = v_family;      -- 지난 코드 정리
  delete from public.family_invites where expires_at <= now();       -- 다른 가족의 만료 코드 정리

  loop
    -- gen_random_uuid() 는 암호학적 난수다. 앞 8자리 16진수를 8자리 10진수로 바꾼다(1천만~9천9백만).
    v_code := (10000000 + (('x' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 8))::bit(32)::bigint % 90000000))::text;
    begin
      insert into public.family_invites (code, family_id, created_by, expires_at)
      values (v_code, v_family, v_uid, now() + interval '15 minutes')
      returning expires_at into v_expires;
      exit;
    exception when unique_violation then
      v_tries := v_tries + 1;
      if v_tries >= 5 then
        return jsonb_build_object('ok', false, 'reason', 'busy');
      end if;
    end;
  end loop;

  return jsonb_build_object('ok', true, 'code', v_code, 'familyId', v_family, 'expiresAt', v_expires);
end;
$$;

revoke all on function public.byeol_create_invite(text) from public;
revoke execute on function public.byeol_create_invite(text) from anon;
grant execute on function public.byeol_create_invite(text) to authenticated;

-- ── 4. 연결 함수: 만료 확인 + 형식 확인 + 틀린 횟수 제한 ──────────────
--  2026-12-02 파일의 byeol_join_family 와 같은 동작이고, 코드를 찾는 부분만 8자리를 받는다.
create or replace function public.byeol_join_family(
  p_code text default null,
  p_role text default null,
  p_name text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid         uuid := auth.uid();
  v_family      text;
  v_role        text := nullif(btrim(coalesce(p_role, '')), '');
  v_name        text := left(btrim(coalesce(p_name, '')), 24);
  v_code        text := nullif(btrim(coalesce(p_code, '')), '');
  v_attempts    integer := 0;
  v_window      timestamptz := now();
  v_blocked     timestamptz;
  v_has_attempt boolean := false;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'reason', 'no-auth');
  end if;
  if v_role is not null and v_role not in ('mom', 'dad') then
    return jsonb_build_object('ok', false, 'reason', 'bad-role');
  end if;

  -- 이미 연결된 계정은 기존 가족에 대한 역할/이름 변경만 허용
  select m.family_id into v_family
    from public.family_members m
   where m.user_id = v_uid
   order by m.created_at desc
   limit 1;

  if v_family is null then
    if v_code is not null then
      -- 같은 계정의 동시 요청이 횟수 제한을 우회하지 못하도록 직렬화
      perform pg_advisory_xact_lock(hashtext(v_uid::text));

      select a.attempts, a.window_started_at, a.blocked_until
        into v_attempts, v_window, v_blocked
        from public.family_invite_attempts a
       where a.user_id = v_uid;
      v_has_attempt := found;

      if v_has_attempt and v_blocked is not null and v_blocked > now() then
        return jsonb_build_object(
          'ok', false, 'reason', 'rate-limited',
          'retryAfter', ceil(extract(epoch from (v_blocked - now())))::integer
        );
      end if;
      if not v_has_attempt or v_window < now() - interval '15 minutes' then
        v_attempts := 0;
        v_window := now();
      end if;

      -- 형식(6~8자리 숫자)이 맞는 코드만 찾는다. 만료된 코드는 쓰이지 않는다.
      if v_code ~ '^[0-9]{6,8}$' then
        select i.family_id into v_family
          from public.family_invites i
         where i.code = v_code
           and i.expires_at > now()
         limit 1;
      end if;

      if v_family is not null and v_role is null then
        return jsonb_build_object('ok', false, 'reason', 'need-role');
      end if;

      if v_family is null then
        v_attempts := v_attempts + 1;
        insert into public.family_invite_attempts
          (user_id, window_started_at, attempts, blocked_until)
        values (
          v_uid, v_window, v_attempts,
          case when v_attempts >= 5 then now() + interval '15 minutes' else null end
        )
        on conflict (user_id) do update
          set window_started_at = excluded.window_started_at,
              attempts = excluded.attempts,
              blocked_until = excluded.blocked_until;

        if v_attempts >= 5 then
          return jsonb_build_object('ok', false, 'reason', 'rate-limited', 'retryAfter', 900);
        end if;
        return jsonb_build_object('ok', false, 'reason', 'no-code');
      end if;

      -- 코드는 만료(15분)까지 둔다 — 엄마·아빠가 각자 한 번씩 넣을 수 있다.
      delete from public.family_invite_attempts where user_id = v_uid;
    elsif v_uid = 'fff6a68c-2ee3-40d1-8ace-1c29d6e200a2'::uuid then
      v_family := 'family';
    else
      return jsonb_build_object('ok', false, 'reason', 'need-code');
    end if;
  end if;

  if v_role is null then
    select m.role into v_role
      from public.family_members m
     where m.user_id = v_uid and m.family_id = v_family;
    if v_role is null then
      return jsonb_build_object('ok', false, 'reason', 'need-role');
    end if;
  end if;

  insert into public.family_members (user_id, family_id, role, display_name)
  values (v_uid, v_family, v_role, v_name)
  on conflict (user_id, family_id) do update
    set role = excluded.role,
        display_name = case when excluded.display_name <> ''
          then excluded.display_name else public.family_members.display_name end;

  select m.role, m.display_name into v_role, v_name
    from public.family_members m
   where m.user_id = v_uid and m.family_id = v_family;

  return jsonb_build_object(
    'ok', true, 'familyId', v_family, 'role', v_role, 'displayName', v_name
  );
end;
$$;

revoke all on function public.byeol_join_family(text, text, text) from public;
revoke execute on function public.byeol_join_family(text, text, text) from anon;
grant execute on function public.byeol_join_family(text, text, text) to authenticated;
