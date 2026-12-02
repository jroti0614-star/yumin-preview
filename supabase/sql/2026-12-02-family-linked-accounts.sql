-- 별별 탐험대 · 부모 계정 가족 연결 보안 설정 (2026-12-02)
-- 실행 전 Supabase SQL Editor에서 대상 프로젝트를 확인하세요.
-- family_state 테이블이 이미 존재한다는 전제입니다.

-- 1) 가족 구성원 및 초대 코드
create table if not exists public.family_members (
  user_id uuid not null references auth.users(id) on delete cascade,
  family_id text not null,
  role text not null check (role in ('mom', 'dad')),
  display_name text not null default '',
  created_at timestamptz not null default now(),
  primary key (user_id, family_id)
);
create index if not exists family_members_family_idx
  on public.family_members (family_id);

create table if not exists public.family_invites (
  code text primary key check (code ~ '^[0-9]{6}$'),
  family_id text not null,
  created_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '15 minutes')
);
alter table public.family_invites
  add column if not exists expires_at timestamptz not null default (now() + interval '15 minutes');
create index if not exists family_invites_family_idx
  on public.family_invites (family_id);
create index if not exists family_invites_expiry_idx
  on public.family_invites (expires_at);

-- 실패 횟수는 클라이언트가 조작할 수 없는 서버 측 테이블에 기록
create table if not exists public.family_invite_attempts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  window_started_at timestamptz not null default now(),
  attempts integer not null default 0 check (attempts between 0 and 5),
  blocked_until timestamptz
);
alter table public.family_invite_attempts enable row level security;
revoke all on table public.family_invite_attempts from anon, authenticated;

alter table public.family_members enable row level security;
alter table public.family_invites enable row level security;

-- RLS와 별개로 Data API에 필요한 테이블 권한을 명시한다.
grant select, insert, update, delete on table public.family_members to authenticated;
grant select, insert, delete on table public.family_invites to authenticated;

-- 2) 로그인 사용자가 접근 가능한 family_state 행 ID
create or replace function public.byeol_my_family_ids()
returns setof text
language sql stable security definer
set search_path = public
as $$
  select 'family'::text
   where auth.uid() = 'fff6a68c-2ee3-40d1-8ace-1c29d6e200a2'::uuid
  union
  select auth.uid()::text
   where auth.uid() is not null
  union
  select m.family_id
    from public.family_members m
   where m.user_id = auth.uid()
$$;

revoke all on function public.byeol_my_family_ids() from public;
revoke execute on function public.byeol_my_family_ids() from anon;
grant execute on function public.byeol_my_family_ids() to authenticated;

-- 3) family_state 정책: 기존 owner/own-row 정책은 유지하고 연결 가족 접근을 추가
drop policy if exists member_select_state on public.family_state;
drop policy if exists member_insert_state on public.family_state;
drop policy if exists member_update_state on public.family_state;

create policy member_select_state on public.family_state
  for select to authenticated
  using (id in (select public.byeol_my_family_ids()));
create policy member_insert_state on public.family_state
  for insert to authenticated
  with check (id in (select public.byeol_my_family_ids()));
create policy member_update_state on public.family_state
  for update to authenticated
  using (id in (select public.byeol_my_family_ids()))
  with check (id in (select public.byeol_my_family_ids()));

-- 3-A) RLS 정책이 과거에 permissive 방식으로 누적되어 있어도
-- 실제 INSERT/UPDATE는 트리거에서 로그인 계정의 가족 소속을 다시 검증한다.
-- 트리거 함수는 SECURITY INVOKER이며 service_role 우회 경로를 만들지 않는다.
create or replace function public.byeol_guard_family_state_write()
returns trigger
language plpgsql
security invoker
set search_path = pg_catalog, public
as $$
declare
  v_uid uuid := auth.uid();
  v_family_id text;
  v_role text;
  v_old_settings jsonb := '{}'::jsonb;
  v_cmd jsonb;
  v_created numeric;
begin
  if v_uid is null then
    raise exception 'authentication required' using errcode = '42501';
  end if;

  if tg_op = 'DELETE' then
    raise exception 'family state deletion is disabled' using errcode = '42501';
  end if;

  if jsonb_typeof(coalesce(new.settings, 'null'::jsonb)) <> 'object' then
    raise exception 'family settings must be a JSON object' using errcode = '22023';
  end if;

  v_family_id := new.id::text;
  if tg_op = 'UPDATE' then
    if old.id::text <> v_family_id then
      raise exception 'family row id cannot be changed' using errcode = '42501';
    end if;
    v_old_settings := coalesce(old.settings, '{}'::jsonb);
  end if;

  if v_uid = 'fff6a68c-2ee3-40d1-8ace-1c29d6e200a2'::uuid
     and v_family_id = 'family' then
    return new;
  end if;

  select m.role into v_role
    from public.family_members m
   where m.user_id = v_uid
     and m.family_id = v_family_id
   limit 1;

  if v_role is null or v_role not in ('mom', 'dad') then
    raise exception 'not an authorized parent in this family' using errcode = '42501';
  end if;

  -- 원격 호출은 서버에서도 종류·형식·유효기간을 검증한다.
  v_cmd := new.settings->'remoteCommand';
  if v_cmd is not null and v_cmd <> 'null'::jsonb
     and v_cmd is distinct from v_old_settings->'remoteCommand' then
    if jsonb_typeof(v_cmd) <> 'object'
       or coalesce(v_cmd->>'id', '') !~ '^[A-Za-z0-9_-]{1,90}$'
       or coalesce(v_cmd->>'kind', '') not in ('preset', 'praise', 'voice')
       or coalesce(jsonb_typeof(v_cmd->'createdAt') <> 'number', true)
       or length(coalesce(v_cmd->>'text', '')) > 140
       or length(coalesce(v_cmd->>'emoji', '')) > 12 then
      raise exception 'invalid remote command' using errcode = '22023';
    end if;

    v_created := (v_cmd->>'createdAt')::numeric;
    if v_created < extract(epoch from now()) * 1000 - 600000
       or v_created > extract(epoch from now()) * 1000 + 60000 then
      raise exception 'remote command expired' using errcode = '22023';
    end if;

    if v_cmd->>'kind' = 'preset'
       and coalesce(v_cmd->>'preset', '') not in ('meal', 'brush', 'bed', 'come', 'clean', 'wash') then
      raise exception 'unknown remote preset' using errcode = '22023';
    end if;

    if v_cmd->>'kind' = 'praise'
       and (coalesce(jsonb_typeof(v_cmd->'stars') <> 'number', true)
         or (v_cmd->>'stars')::numeric < 0
         or (v_cmd->>'stars')::numeric > 5) then
      raise exception 'invalid praise command' using errcode = '22023';
    end if;

    if v_cmd->>'kind' = 'voice'
       and (jsonb_typeof(new.settings->'voiceClip') <> 'object'
         or length(coalesce(new.settings->'voiceClip'->>'data', '')) > 200000
         or coalesce(new.settings->'voiceClip'->>'data', '') !~ '^data:audio/(webm|mp4|ogg|mpeg|aac|m4a|x-m4a)(;[^,]*)?;base64,') then
      raise exception 'invalid voice message payload' using errcode = '22023';
    end if;
  end if;

  -- 태블릿 호출 처리 보고값은 형식과 시각만 검증한다.
  -- 동일한 가족의 보호자도 이 값을 기록할 수 있으므로 기기 실행의 암호학적 증명으로 취급하지 않는다.
  if new.settings->'remoteCommandAck' is not null
     and new.settings->'remoteCommandAck' <> 'null'::jsonb
     and new.settings->'remoteCommandAck' is distinct from v_old_settings->'remoteCommandAck'
     and (jsonb_typeof(new.settings->'remoteCommandAck') <> 'object'
       or coalesce(new.settings->'remoteCommandAck'->>'id', '') !~ '^[A-Za-z0-9_-]{1,90}$'
       or coalesce(new.settings->'remoteCommandAck'->>'status', '') not in ('shown', 'acknowledged', 'expired')
       or coalesce(jsonb_typeof(new.settings->'remoteCommandAck'->'at') <> 'number', true)
       or (new.settings->'remoteCommandAck'->>'at')::numeric < extract(epoch from now()) * 1000 - 86400000
       or (new.settings->'remoteCommandAck'->>'at')::numeric > extract(epoch from now()) * 1000 + 60000) then
    raise exception 'invalid remote command acknowledgement' using errcode = '22023';
  end if;

  -- 최근 호출 이력은 20건 이하, 허용된 상태·필드만 저장한다.
  if new.settings->'remoteCommandHistory' is not null
     and new.settings->'remoteCommandHistory' <> 'null'::jsonb then
    if jsonb_typeof(new.settings->'remoteCommandHistory') <> 'array'
       or jsonb_array_length(new.settings->'remoteCommandHistory') > 20 then
      raise exception 'invalid remote command history' using errcode = '22023';
    end if;
    for v_cmd in select value from jsonb_array_elements(new.settings->'remoteCommandHistory') loop
      if jsonb_typeof(v_cmd) <> 'object'
         or coalesce(v_cmd->>'id', '') !~ '^[A-Za-z0-9_-]{1,90}
     and new.settings->'otaRequest' <> 'null'::jsonb
     and new.settings->'otaRequest' is distinct from v_old_settings->'otaRequest'
     and (coalesce(new.settings->'otaRequest'->>'id', '') !~ '^[A-Za-z0-9_-]{1,90}$'
       or coalesce(jsonb_typeof(new.settings->'otaRequest'->'at') <> 'number', true)) then
    raise exception 'invalid OTA request' using errcode = '22023';
  end if;

  if new.settings->'screenShareRequest' is not null
     and new.settings->'screenShareRequest' <> 'null'::jsonb
     and new.settings->'screenShareRequest' is distinct from v_old_settings->'screenShareRequest'
     and (coalesce(new.settings->'screenShareRequest'->>'id', '') !~ '^[A-Za-z0-9_-]{1,90}$'
       or coalesce(jsonb_typeof(new.settings->'screenShareRequest'->'at') <> 'number', true)) then
    raise exception 'invalid screen share request' using errcode = '22023';
  end if;

  if new.settings->'uninstallReq' is not null
     and new.settings->'uninstallReq' <> 'null'::jsonb
     and new.settings->'uninstallReq' is distinct from v_old_settings->'uninstallReq'
     and coalesce(new.settings->'uninstallReq'->>'pkg', '') !~ '^[A-Za-z0-9_]+([.][A-Za-z0-9_]+)+$' then
    raise exception 'invalid app removal request' using errcode = '22023';
  end if;

  return new;
end;
$$;

revoke all on function public.byeol_guard_family_state_write() from public;
revoke execute on function public.byeol_guard_family_state_write() from anon, authenticated;

drop trigger if exists byeol_family_state_member_guard on public.family_state;
create trigger byeol_family_state_member_guard
before insert or update or delete on public.family_state
for each row execute function public.byeol_guard_family_state_write();

-- 4) 구성원 정책
drop policy if exists member_read on public.family_members;
drop policy if exists member_update_self on public.family_members;
drop policy if exists member_delete on public.family_members;

create policy member_read on public.family_members
  for select to authenticated
  using (user_id = auth.uid()
      or family_id in (select public.byeol_my_family_ids()));
create policy member_update_self on public.family_members
  for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid()
      and family_id in (select public.byeol_my_family_ids()));
create policy member_delete on public.family_members
  for delete to authenticated
  using (user_id = auth.uid()
      or (auth.uid() = 'fff6a68c-2ee3-40d1-8ace-1c29d6e200a2'::uuid
          and family_id = 'family'));

-- 5) 초대 코드는 해당 가족의 로그인 구성원만 읽고 만들고 폐기
drop policy if exists invite_read on public.family_invites;
drop policy if exists invite_write on public.family_invites;
drop policy if exists invite_delete on public.family_invites;

create policy invite_read on public.family_invites
  for select to authenticated
  using (family_id in (select public.byeol_my_family_ids()));
create policy invite_write on public.family_invites
  for insert to authenticated
  with check (created_by = auth.uid()
      and family_id in (select public.byeol_my_family_ids()));
create policy invite_delete on public.family_invites
  for delete to authenticated
  using (family_id in (select public.byeol_my_family_ids()));

-- 6) 초대 코드 검증·소비. 코드는 1회용, 사용자별 15분당 최대 5회 실패.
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
  v_uid uuid := auth.uid();
  v_family text;
  v_role text := nullif(btrim(coalesce(p_role, '')), '');
  v_name text := left(btrim(coalesce(p_name, '')), 24);
  v_attempts integer := 0;
  v_window timestamptz := now();
  v_blocked timestamptz;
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
    if nullif(btrim(coalesce(p_code, '')), '') is not null then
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

      select i.family_id into v_family
        from public.family_invites i
       where i.code = btrim(p_code)
         and i.expires_at > now()
       for update;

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

      -- 선택한 초대 행 잠금 상태에서 삭제하므로 동일 코드의 중복 가입 방지
      delete from public.family_invites where code = btrim(p_code);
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

-- 7) 현재 로그인 계정의 가족 연결 상태
create or replace function public.byeol_my_family()
returns jsonb
language sql stable security definer
set search_path = public
as $$
  select coalesce(
    (select jsonb_build_object(
        'familyId', m.family_id,
        'role', m.role,
        'displayName', m.display_name,
        'createdAt', m.created_at
      )
       from public.family_members m
      where m.user_id = auth.uid()
      order by m.created_at desc
      limit 1),
    jsonb_build_object('familyId', null, 'role', null, 'displayName', '')
  )
$$;

revoke all on function public.byeol_my_family() from public;
revoke execute on function public.byeol_my_family() from anon;
grant execute on function public.byeol_my_family() to authenticated;


-- Remote command acknowledgement validation is covered by isolated PostgreSQL regression tests (named DO blocks, including malformed status rejection).

         or coalesce(v_cmd->>'status', '') not in ('shown', 'acknowledged', 'expired')
         or coalesce(v_cmd->>'kind', '') not in ('preset', 'praise', 'voice')
         or coalesce(jsonb_typeof(v_cmd->'at') <> 'number', true)
         or coalesce(jsonb_typeof(v_cmd->'createdAt') <> 'number', true)
         or length(coalesce(v_cmd->>'sender', '')) > 10
         or length(coalesce(v_cmd->>'text', '')) > 80 then
        raise exception 'invalid remote command history item' using errcode = '22023';
      end if;
    end loop;
  end if;

  if new.settings->'otaRequest' is not null
     and new.settings->'otaRequest' <> 'null'::jsonb
     and new.settings->'otaRequest' is distinct from v_old_settings->'otaRequest'
     and (coalesce(new.settings->'otaRequest'->>'id', '') !~ '^[A-Za-z0-9_-]{1,90}$'
       or coalesce(jsonb_typeof(new.settings->'otaRequest'->'at') <> 'number', true)) then
    raise exception 'invalid OTA request' using errcode = '22023';
  end if;

  if new.settings->'screenShareRequest' is not null
     and new.settings->'screenShareRequest' <> 'null'::jsonb
     and new.settings->'screenShareRequest' is distinct from v_old_settings->'screenShareRequest'
     and (coalesce(new.settings->'screenShareRequest'->>'id', '') !~ '^[A-Za-z0-9_-]{1,90}$'
       or coalesce(jsonb_typeof(new.settings->'screenShareRequest'->'at') <> 'number', true)) then
    raise exception 'invalid screen share request' using errcode = '22023';
  end if;

  if new.settings->'uninstallReq' is not null
     and new.settings->'uninstallReq' <> 'null'::jsonb
     and new.settings->'uninstallReq' is distinct from v_old_settings->'uninstallReq'
     and coalesce(new.settings->'uninstallReq'->>'pkg', '') !~ '^[A-Za-z0-9_]+([.][A-Za-z0-9_]+)+$' then
    raise exception 'invalid app removal request' using errcode = '22023';
  end if;

  return new;
end;
$$;

revoke all on function public.byeol_guard_family_state_write() from public;
revoke execute on function public.byeol_guard_family_state_write() from anon, authenticated;

drop trigger if exists byeol_family_state_member_guard on public.family_state;
create trigger byeol_family_state_member_guard
before insert or update or delete on public.family_state
for each row execute function public.byeol_guard_family_state_write();

-- 4) 구성원 정책
drop policy if exists member_read on public.family_members;
drop policy if exists member_update_self on public.family_members;
drop policy if exists member_delete on public.family_members;

create policy member_read on public.family_members
  for select to authenticated
  using (user_id = auth.uid()
      or family_id in (select public.byeol_my_family_ids()));
create policy member_update_self on public.family_members
  for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid()
      and family_id in (select public.byeol_my_family_ids()));
create policy member_delete on public.family_members
  for delete to authenticated
  using (user_id = auth.uid()
      or (auth.uid() = 'fff6a68c-2ee3-40d1-8ace-1c29d6e200a2'::uuid
          and family_id = 'family'));

-- 5) 초대 코드는 해당 가족의 로그인 구성원만 읽고 만들고 폐기
drop policy if exists invite_read on public.family_invites;
drop policy if exists invite_write on public.family_invites;
drop policy if exists invite_delete on public.family_invites;

create policy invite_read on public.family_invites
  for select to authenticated
  using (family_id in (select public.byeol_my_family_ids()));
create policy invite_write on public.family_invites
  for insert to authenticated
  with check (created_by = auth.uid()
      and family_id in (select public.byeol_my_family_ids()));
create policy invite_delete on public.family_invites
  for delete to authenticated
  using (family_id in (select public.byeol_my_family_ids()));

-- 6) 초대 코드 검증·소비. 코드는 1회용, 사용자별 15분당 최대 5회 실패.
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
  v_uid uuid := auth.uid();
  v_family text;
  v_role text := nullif(btrim(coalesce(p_role, '')), '');
  v_name text := left(btrim(coalesce(p_name, '')), 24);
  v_attempts integer := 0;
  v_window timestamptz := now();
  v_blocked timestamptz;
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
    if nullif(btrim(coalesce(p_code, '')), '') is not null then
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

      select i.family_id into v_family
        from public.family_invites i
       where i.code = btrim(p_code)
         and i.expires_at > now()
       for update;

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

      -- 선택한 초대 행 잠금 상태에서 삭제하므로 동일 코드의 중복 가입 방지
      delete from public.family_invites where code = btrim(p_code);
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

-- 7) 현재 로그인 계정의 가족 연결 상태
create or replace function public.byeol_my_family()
returns jsonb
language sql stable security definer
set search_path = public
as $$
  select coalesce(
    (select jsonb_build_object(
        'familyId', m.family_id,
        'role', m.role,
        'displayName', m.display_name,
        'createdAt', m.created_at
      )
       from public.family_members m
      where m.user_id = auth.uid()
      order by m.created_at desc
      limit 1),
    jsonb_build_object('familyId', null, 'role', null, 'displayName', '')
  )
$$;

revoke all on function public.byeol_my_family() from public;
revoke execute on function public.byeol_my_family() from anon;
grant execute on function public.byeol_my_family() to authenticated;


-- Remote command acknowledgement validation is covered by isolated PostgreSQL regression tests (named DO blocks, including malformed status rejection).
