-- 별별 탐험대 · 부모 폰 각자 아이디 연결 (2026-12-02)
--   태블릿이 6자리 '가족 연결 코드'를 만들고, 엄마·아빠가 각자 자기 계정으로
--   parent.html 에 로그인해 코드를 넣으면 같은 family_state 행을 함께 쓴다.
--   역할(mom/dad)은 family_members 에 남아 호출·목소리·알림을 자동으로 구분한다.
--
--   기존 호환:
--     · family_state 의 family_parent(주인 계정 ALL) / own_row_*(id = auth.uid()) 정책은 그대로 둔다.
--     · 주인 계정(thskek11@naver.com)의 기존 행 id = 'family' 도 그대로 쓴다.

-- ── 1. 표 ─────────────────────────────────────────────────
create table if not exists public.family_members (
  user_id      uuid        not null references auth.users(id) on delete cascade,
  family_id    text        not null,
  role         text        not null check (role in ('mom', 'dad')),
  display_name text        not null default '',
  created_at   timestamptz not null default now(),
  primary key (user_id, family_id)
);
create index if not exists family_members_family_idx on public.family_members (family_id);

create table if not exists public.family_invites (
  code       text        primary key check (code ~ '^[0-9]{6}

alter table public.family_members enable row level security;
alter table public.family_invites enable row level security;

-- ── 2. 이 계정이 쓸 수 있는 가족 행 id ─────────────────────
--  · 주인 계정 → 'family' (예전 공용 행)
--  · 모든 로그인 계정 → 자기 uid 행 (own_row_* 와 같은 규칙)
--  · 초대 코드로 연결된 계정 → 그 가족의 family_id
--  security definer 라서 family_members 의 RLS 를 다시 타지 않는다(재귀 없음).
create or replace function public.byeol_my_family_ids()
returns setof text
language sql
stable
security definer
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

-- ── 3. family_state: 연결된 부모도 같은 행을 읽고 쓴다 ─────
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

-- ── 4. family_members: 내가 연결된 가족의 구성원을 본다 ────
drop policy if exists member_read on public.family_members;
drop policy if exists member_update_self on public.family_members;
drop policy if exists member_delete on public.family_members;

create policy member_read on public.family_members
  for select to authenticated
  using (user_id = auth.uid() or family_id in (select public.byeol_my_family_ids()));

create policy member_update_self on public.family_members
  for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and family_id in (select public.byeol_my_family_ids()));

create policy member_delete on public.family_members
  for delete to authenticated
  using (user_id = auth.uid()
         or family_id = (select auth.uid())::text
         or auth.uid() = 'fff6a68c-2ee3-40d1-8ace-1c29d6e200a2'::uuid);

-- 직접 insert 정책은 두지 않는다 — 연결은 아래 함수(코드 확인)로만 한다.

-- ── 5. family_invites: 태블릿이 코드를 만들고, 가족만 본다 ─
drop policy if exists invite_read on public.family_invites;
drop policy if exists invite_write on public.family_invites;
drop policy if exists invite_delete on public.family_invites;

create policy invite_read on public.family_invites
  for select to authenticated
  using (family_id in (select public.byeol_my_family_ids()));

create policy invite_write on public.family_invites
  for insert to authenticated
  with check (created_by = auth.uid() and family_id in (select public.byeol_my_family_ids()));

create policy invite_delete on public.family_invites
  for delete to authenticated
  using (family_id in (select public.byeol_my_family_ids()));

-- ── 6. 연결 함수 (코드 확인 + 역할 저장) ───────────────────
--  byeol_join_family(p_code, p_role, p_name)
--   · 이미 연결된 계정이면 가족을 그대로 두고 역할·이름만 바꾼다(역할 전환).
--   · 처음이면 6자리 코드로 가족을 찾는다. 주인 계정은 코드 없이 'family' 로 연결된다.
--   · 역할은 'mom' | 'dad' 만 받는다.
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
  v_attempts integer := 0;
  v_window timestamptz := now();
  v_blocked timestamptz;
  v_existing boolean := false;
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
    if nullif(btrim(coalesce(p_code, '')), '') is not null then
      -- Serialize attempts per account so parallel guesses cannot bypass the limit.
      perform pg_advisory_xact_lock(hashtext(v_uid::text));
      select a.attempts, a.window_started_at, a.blocked_until
        into v_attempts, v_window, v_blocked
        from public.family_invite_attempts a
       where a.user_id = v_uid;
      v_existing := found;
      if v_existing and v_blocked is not null and v_blocked > now() then
        return jsonb_build_object('ok', false, 'reason', 'rate-limited',
                                  'retryAfter', ceil(extract(epoch from (v_blocked - now())))::integer);
      end if;
      if not v_existing or v_window < now() - interval '15 minutes' then
        v_attempts := 0;
        v_window := now();
      end if;

      -- Lock and consume a valid code in this transaction: one code can connect only one account.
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
        insert into public.family_invite_attempts (user_id, window_started_at, attempts, blocked_until)
        values (v_uid, v_window, v_attempts,
                case when v_attempts >= 5 then now() + interval '15 minutes' else null end)
        on conflict (user_id) do update
          set window_started_at = excluded.window_started_at,
              attempts = excluded.attempts,
              blocked_until = excluded.blocked_until;
        return jsonb_build_object('ok', false, 'reason', 'no-code');
      end if;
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

-- ── 7. 이 계정의 연결 상태 (parent.html 이 로그인 직후 부른다) ─
create or replace function public.byeol_my_family()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (select jsonb_build_object('familyId', m.family_id, 'role', m.role,
                               'displayName', m.display_name, 'createdAt', m.created_at)
       from public.family_members m
      where m.user_id = auth.uid()
      order by m.created_at desc
      limit 1),
    jsonb_build_object('familyId', null, 'role', null, 'displayName', ''));
$$;

revoke all on function public.byeol_my_family() from public;
revoke execute on function public.byeol_my_family() from anon;
grant execute on function public.byeol_my_family() to authenticated;
),
  family_id  text        not null,
  created_by uuid        not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '15 minutes')
);
alter table public.family_invites
  add column if not exists expires_at timestamptz not null default (now() + interval '15 minutes');
create index if not exists family_invites_family_idx on public.family_invites (family_id);
create index if not exists family_invites_expiry_idx on public.family_invites (expires_at);

-- Invalid invite attempts are tracked server-side to prevent six-digit code guessing.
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

-- ── 2. 이 계정이 쓸 수 있는 가족 행 id ─────────────────────
--  · 주인 계정 → 'family' (예전 공용 행)
--  · 모든 로그인 계정 → 자기 uid 행 (own_row_* 와 같은 규칙)
--  · 초대 코드로 연결된 계정 → 그 가족의 family_id
--  security definer 라서 family_members 의 RLS 를 다시 타지 않는다(재귀 없음).
create or replace function public.byeol_my_family_ids()
returns setof text
language sql
stable
security definer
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

-- ── 3. family_state: 연결된 부모도 같은 행을 읽고 쓴다 ─────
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

-- ── 4. family_members: 내가 연결된 가족의 구성원을 본다 ────
drop policy if exists member_read on public.family_members;
drop policy if exists member_update_self on public.family_members;
drop policy if exists member_delete on public.family_members;

create policy member_read on public.family_members
  for select to authenticated
  using (user_id = auth.uid() or family_id in (select public.byeol_my_family_ids()));

create policy member_update_self on public.family_members
  for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and family_id in (select public.byeol_my_family_ids()));

create policy member_delete on public.family_members
  for delete to authenticated
  using (user_id = auth.uid()
         or family_id = (select auth.uid())::text
         or auth.uid() = 'fff6a68c-2ee3-40d1-8ace-1c29d6e200a2'::uuid);

-- 직접 insert 정책은 두지 않는다 — 연결은 아래 함수(코드 확인)로만 한다.

-- ── 5. family_invites: 태블릿이 코드를 만들고, 가족만 본다 ─
drop policy if exists invite_read on public.family_invites;
drop policy if exists invite_write on public.family_invites;
drop policy if exists invite_delete on public.family_invites;

create policy invite_read on public.family_invites
  for select to authenticated
  using (family_id in (select public.byeol_my_family_ids()));

create policy invite_write on public.family_invites
  for insert to authenticated
  with check (created_by = auth.uid() and family_id in (select public.byeol_my_family_ids()));

create policy invite_delete on public.family_invites
  for delete to authenticated
  using (family_id in (select public.byeol_my_family_ids()));

-- ── 6. 연결 함수 (코드 확인 + 역할 저장) ───────────────────
--  byeol_join_family(p_code, p_role, p_name)
--   · 이미 연결된 계정이면 가족을 그대로 두고 역할·이름만 바꾼다(역할 전환).
--   · 처음이면 6자리 코드로 가족을 찾는다. 주인 계정은 코드 없이 'family' 로 연결된다.
--   · 역할은 'mom' | 'dad' 만 받는다.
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
    if nullif(btrim(coalesce(p_code, '')), '') is not null then
      select i.family_id into v_family
        from public.family_invites i
       where i.code = btrim(p_code);
      if v_family is null then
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

-- ── 7. 이 계정의 연결 상태 (parent.html 이 로그인 직후 부른다) ─
create or replace function public.byeol_my_family()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (select jsonb_build_object('familyId', m.family_id, 'role', m.role,
                               'displayName', m.display_name, 'createdAt', m.created_at)
       from public.family_members m
      where m.user_id = auth.uid()
      order by m.created_at desc
      limit 1),
    jsonb_build_object('familyId', null, 'role', null, 'displayName', ''));
$$;

revoke all on function public.byeol_my_family() from public;
revoke execute on function public.byeol_my_family() from anon;
grant execute on function public.byeol_my_family() to authenticated;
