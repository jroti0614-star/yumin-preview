-- 별별 탐험대 · 가족 연결 코드 보안 강화 (2026-12-02)
--   2026-12-02-family-linked-accounts.sql 다음에 실행한다. 여러 번 실행해도 안전하다.
--
--   고치는 것
--     1) 코드에 만료 시간을 둔다 (15분). 오래된 코드로는 연결되지 않는다.
--     2) 코드 맞히기(무차별 대입)를 막는다 — 계정당 15분에 5번 틀리면 잠깐 막는다.
--     3) 코드를 클라이언트가 직접 insert 하지 못하게 하고, 서버 함수(byeol_create_invite)가
--        8자리 무작위 코드를 만든다. 직접 insert 가 가능하면 '이미 있는 코드' 충돌(409)로
--        다른 가족의 코드가 있는지 알아낼 수 있었다.
--     4) 기존 6자리 코드는 만료될 때까지(최대 15분) 그대로 동작한다.
--
--   배포 순서: ① 이 SQL 실행 → ② yumin-preview 의 웹 변경(sync.js · parent.html) 배포.
--   ①과 ② 사이에는 태블릿에서 새 코드 만들기만 잠시 안 된다(이미 연결된 부모 폰은 영향 없음).

-- ── 1. 코드 형식: 6~8자리 숫자 (기존 6자리 + 새 8자리) ──────────────
alter table public.family_invites drop constraint if exists family_invites_code_check;
alter table public.family_invites
  add constraint family_invites_code_check check (code ~ '^[0-9]{6,8}$');

-- ── 2. 틀린 시도 기록 (무차별 대입 방지) ────────────────────────────
create table if not exists public.family_join_attempts (
  id      bigint generated always as identity primary key,
  user_id uuid        not null,
  at      timestamptz not null default now()
);
create index if not exists family_join_attempts_user_idx
  on public.family_join_attempts (user_id, at desc);

-- 정책을 하나도 두지 않는다 = 클라이언트는 읽지도 쓰지도 못하고, 아래 security definer 함수만 만진다.
alter table public.family_join_attempts enable row level security;
revoke all on public.family_join_attempts from anon, authenticated;

-- ── 3. 클라이언트의 직접 insert 를 막는다 ───────────────────────────
drop policy if exists invite_write on public.family_invites;
revoke insert, update on public.family_invites from anon, authenticated;

-- ── 4. 코드 만들기 (서버가 무작위 8자리를 만든다) ──────────────────
--  byeol_create_invite(p_family_id)
--   · p_family_id 를 비우면 내 가족(연결된 가족 → 주인 계정이면 'family' → 아니면 내 uid)
--   · 내가 쓸 수 있는 가족(byeol_my_family_ids)이 아니면 거부한다.
--   · 같은 가족의 만료된 코드는 정리하고, 새 코드를 돌려준다.
create or replace function public.byeol_create_invite(p_family_id text default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid    uuid := auth.uid();
  v_family text := nullif(btrim(coalesce(p_family_id, '')), '');
  v_code   text;
  v_tries  int := 0;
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

  delete from public.family_invites
   where family_id = v_family
     and created_at < now() - interval '15 minutes';

  loop
    -- gen_random_uuid() 는 암호학적 난수다. 앞 8자리 16진수를 8자리 10진수로 바꾼다.
    v_code := (10000000 + (('x' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 8))::bit(32)::bigint % 90000000))::text;
    begin
      insert into public.family_invites (code, family_id, created_by)
      values (v_code, v_family, v_uid);
      exit;
    exception when unique_violation then
      v_tries := v_tries + 1;
      if v_tries >= 5 then
        return jsonb_build_object('ok', false, 'reason', 'busy');
      end if;
    end;
  end loop;

  return jsonb_build_object('ok', true, 'code', v_code, 'familyId', v_family,
                            'expiresAt', now() + interval '15 minutes');
end;
$$;

revoke all on function public.byeol_create_invite(text) from public;
revoke execute on function public.byeol_create_invite(text) from anon;
grant execute on function public.byeol_create_invite(text) to authenticated;

-- ── 5. 연결 함수: 만료 확인 + 틀린 횟수 제한 ───────────────────────
--  기존 byeol_join_family 와 같은 동작이고, 코드로 가족을 찾는 부분만 바뀐다.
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
  v_uid    uuid := auth.uid();
  v_family text;
  v_role   text := nullif(btrim(coalesce(p_role, '')), '');
  v_name   text := left(btrim(coalesce(p_name, '')), 24);
  v_code   text := nullif(btrim(coalesce(p_code, '')), '');
  v_fails  int;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'reason', 'no-auth');
  end if;
  if v_role is not null and v_role not in ('mom', 'dad') then
    return jsonb_build_object('ok', false, 'reason', 'bad-role');
  end if;

  select m.family_id into v_family
    from public.family_members m
   where m.user_id = v_uid
   order by m.created_at desc
   limit 1;

  if v_family is null then
    if v_code is not null then
      -- 15분 안에 5번 틀렸으면 더 받지 않는다.
      select count(*) into v_fails
        from public.family_join_attempts a
       where a.user_id = v_uid and a.at > now() - interval '15 minutes';
      if v_fails >= 5 then
        return jsonb_build_object('ok', false, 'reason', 'too-many');
      end if;

      if v_code ~ '^[0-9]{6,8}$' then
        select i.family_id into v_family
          from public.family_invites i
         where i.code = v_code
           and i.created_at > now() - interval '15 minutes';
      end if;

      if v_family is null then
        insert into public.family_join_attempts (user_id) values (v_uid);
        -- 오래된 기록은 가끔 정리한다.
        delete from public.family_join_attempts where at < now() - interval '1 day';
        return jsonb_build_object('ok', false, 'reason', 'no-code');
      end if;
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
         display_name = case when excluded.display_name <> '' then excluded.display_name
                             else public.family_members.display_name end;

  select m.role, m.display_name into v_role, v_name
    from public.family_members m
   where m.user_id = v_uid and m.family_id = v_family;

  return jsonb_build_object('ok', true, 'familyId', v_family, 'role', v_role, 'displayName', v_name);
end;
$$;

revoke all on function public.byeol_join_family(text, text, text) from public;
revoke execute on function public.byeol_join_family(text, text, text) from anon;
grant execute on function public.byeol_join_family(text, text, text) to authenticated;
