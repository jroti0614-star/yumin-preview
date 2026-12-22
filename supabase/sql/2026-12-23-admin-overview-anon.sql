-- 별별 탐험대 · 관리자 통계 RPC (2026-12-23 · 비로그인 익명 방문 통계 추가)
--   독립 관리자 웹 앱(admin.html)이 비공개 미니앱(byeol-analytics) 없이도
--   같은 집계를 읽을 수 있게 하는 서버 잠금 함수.
--
--   · 관리자 이메일(thskek11@naver.com)이 아닌 요청은 함수 첫 줄에서
--     ERRCODE 42501('forbidden')로 거부한다(auth.jwt() 의 email 클레임 검사).
--   · public · anon 에서는 실행 권한을 회수하고 authenticated 에만 준다.
--   · SECURITY DEFINER + SET search_path = public — RLS 를 우회해 집계만 돌려주고,
--     원문 행·개인정보(아이 이름·생년월일 등)는 응답에 담지 않는다.
--   · app_telemetry · anon_telemetry 는 여전히 어떤 클라이언트 키로도 SELECT 할 수 없다.
--   · 여러 번 실행해도 안전하다(create or replace / revoke / grant).
--
--   반환 JSON 은 비공개 미니앱 byeol-analytics/app.py 의 _build() 와 같은 모양이다.
--   (ok, generatedAt, generatedAtIso, families, familiesState, members, active,
--    events, firstAt, lastAt, activeDaily, clicks, clickDaily, clickEventDaily,
--    errors{total7,total30,byVersion,byName,recent}, versions, flows, anon)
--   anon = 2026-12-23 추가: 비로그인 익명 방문(anon_telemetry) 집계 —
--     today/7d/30d/all{visits,views}, firstAt, lastAt, daily[], pages[], clicks[], kinds[], langs[], refs[]
--   p_days 는 7 또는 30 으로 보정해 'days' 에 담아 돌려준다(집계 자체는 7일·30일을 함께 준다).

create or replace function public.byeol_admin_overview(p_days int default 7)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_days int;
  v_out  jsonb;
begin
  if lower(coalesce(auth.jwt() ->> 'email', '')) <> 'thskek11@naver.com' then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  v_days := case when coalesce(p_days, 7) >= 30 then 30 else 7 end;

  with k as (
    select date_trunc('day', now() at time zone 'Asia/Seoul') at time zone 'Asia/Seoul' as d0
  ),
  c as (
    select jsonb_build_object(
      'families', (select count(*) from (select id::text as fid from public.family_state
                                          union
                                          select family_id as fid from public.family_members) u),
      'families_state', (select count(*) from public.family_state),
      'members', (select count(*) from public.family_members),
      'fam_today', (select count(distinct family_id) from public.app_telemetry where created_at >= (select d0 from k)),
      'fam_7d', (select count(distinct family_id) from public.app_telemetry where created_at >= now() - interval '7 days'),
      'fam_30d', (select count(distinct family_id) from public.app_telemetry where created_at >= now() - interval '30 days'),
      'dev_today', (select count(distinct device_id) from public.app_telemetry where created_at >= (select d0 from k)),
      'dev_7d', (select count(distinct device_id) from public.app_telemetry where created_at >= now() - interval '7 days'),
      'dev_30d', (select count(distinct device_id) from public.app_telemetry where created_at >= now() - interval '30 days'),
      'dev_all', (select count(distinct device_id) from public.app_telemetry),
      'events_today', (select count(*) from public.app_telemetry where created_at >= (select d0 from k)),
      'events_7d', (select count(*) from public.app_telemetry where created_at >= now() - interval '7 days'),
      'events_30d', (select count(*) from public.app_telemetry where created_at >= now() - interval '30 days'),
      'events_all', (select count(*) from public.app_telemetry),
      'first_at', to_char((select min(created_at) from public.app_telemetry) at time zone 'Asia/Seoul', 'MM-DD HH24:MI'),
      'last_at', to_char((select max(created_at) from public.app_telemetry) at time zone 'Asia/Seoul', 'MM-DD HH24:MI')
    ) as j
  ),
  active_daily as (
    select coalesce(jsonb_agg(jsonb_build_object(
             'day', s.day, 'families', s.families, 'devices', s.devices, 'events', s.events
           ) order by s.day), '[]'::jsonb) as j
    from (
      select to_char(created_at at time zone 'Asia/Seoul', 'YYYY-MM-DD') as day,
             count(distinct family_id) as families,
             count(distinct device_id) as devices,
             count(*) as events
      from public.app_telemetry
      where created_at >= now() - interval '30 days'
      group by 1
    ) s
  ),
  clicks as (
    select coalesce(jsonb_agg(jsonb_build_object(
             'surface', coalesce(s.surface, ''),
             'event', coalesce(s.event_name, ''),
             'n7', s.n7, 'n30', s.n30,
             'lastAt', to_char(s.last_at at time zone 'Asia/Seoul', 'MM-DD HH24:MI')
           ) order by s.n30 desc), '[]'::jsonb) as j
    from (
      select surface, event_name,
             count(*) filter (where created_at >= now() - interval '7 days') as n7,
             count(*) as n30,
             max(created_at) as last_at
      from public.app_telemetry
      where event_type = 'click' and created_at >= now() - interval '30 days'
      group by 1, 2
      order by n30 desc
      limit 60
    ) s
  ),
  click_days as (
    select coalesce(jsonb_agg(jsonb_build_object(
             'day', s.day, 'event', coalesce(s.event_name, ''), 'n', s.n
           ) order by s.day, s.event_name), '[]'::jsonb) as j
    from (
      with top as (
        select event_name from public.app_telemetry
        where event_type = 'click' and created_at >= now() - interval '30 days'
        group by 1 order by count(*) desc limit 8
      )
      select to_char(created_at at time zone 'Asia/Seoul', 'YYYY-MM-DD') as day,
             event_name, count(*) as n
      from public.app_telemetry
      where event_type = 'click' and created_at >= now() - interval '30 days'
        and event_name in (select event_name from top)
      group by 1, 2
    ) s
  ),
  click_daily as (
    select coalesce(jsonb_agg(jsonb_build_object('day', s.day, 'n', s.n) order by s.day), '[]'::jsonb) as j
    from (
      select to_char(created_at at time zone 'Asia/Seoul', 'YYYY-MM-DD') as day, count(*) as n
      from public.app_telemetry
      where event_type = 'click' and created_at >= now() - interval '30 days'
      group by 1
    ) s
  ),
  err_ver as (
    select coalesce(jsonb_agg(jsonb_build_object(
             'surface', coalesce(s.surface, ''),
             'appVersion', s.app_version,
             'webBuild', s.web_build,
             'n7', s.n7, 'n30', s.n30,
             'lastAt', to_char(s.last_at at time zone 'Asia/Seoul', 'MM-DD HH24:MI')
           ) order by s.n30 desc), '[]'::jsonb) as j
    from (
      select surface, coalesce(app_version, '') as app_version, coalesce(web_build, '') as web_build,
             count(*) as n30,
             count(*) filter (where created_at >= now() - interval '7 days') as n7,
             max(created_at) as last_at
      from public.app_telemetry
      where event_type = 'error' and created_at >= now() - interval '30 days'
      group by 1, 2, 3
      order by n30 desc
      limit 30
    ) s
  ),
  err_name as (
    select coalesce(jsonb_agg(jsonb_build_object(
             'event', coalesce(s.event_name, ''), 'n7', s.n7, 'n30', s.n30
           ) order by s.n30 desc), '[]'::jsonb) as j
    from (
      select event_name,
             count(*) as n30,
             count(*) filter (where created_at >= now() - interval '7 days') as n7
      from public.app_telemetry
      where event_type = 'error' and created_at >= now() - interval '30 days'
      group by 1
      order by n30 desc
      limit 20
    ) s
  ),
  err_recent as (
    select coalesce(jsonb_agg(jsonb_build_object(
             'at', to_char(s.created_at at time zone 'Asia/Seoul', 'MM-DD HH24:MI'),
             'surface', coalesce(s.surface, ''),
             'event', coalesce(s.event_name, ''),
             'appVersion', s.app_version,
             'webBuild', s.web_build,
             'msg', s.msg, 'loc', s.loc, 'where', s.where_, 'status', s.status
           ) order by s.created_at desc), '[]'::jsonb) as j
    from (
      select created_at, surface, event_name,
             coalesce(app_version, '') as app_version, coalesce(web_build, '') as web_build,
             left(coalesce(meta->>'msg', ''), 200) as msg,
             left(coalesce(meta->>'at', ''), 80) as loc,
             left(coalesce(meta->>'where', ''), 40) as where_,
             left(coalesce(meta->>'status', ''), 12) as status
      from public.app_telemetry
      where event_type = 'error'
      order by created_at desc
      limit 40
    ) s
  ),
  versions as (
    select coalesce(jsonb_agg(jsonb_build_object(
             'surface', coalesce(s.surface, ''),
             'appVersion', s.app_version,
             'webBuild', s.web_build,
             'n', s.n, 'n7', s.n7,
             'devices', s.devices,
             'lastAt', to_char(s.last_at at time zone 'Asia/Seoul', 'MM-DD HH24:MI')
           ) order by s.n desc), '[]'::jsonb) as j
    from (
      select surface, coalesce(app_version, '') as app_version, coalesce(web_build, '') as web_build,
             count(*) as n,
             count(*) filter (where created_at >= now() - interval '7 days') as n7,
             count(distinct device_id) as devices,
             max(created_at) as last_at
      from public.app_telemetry
      where event_type = 'session' and created_at >= now() - interval '30 days'
      group by 1, 2, 3
      order by n desc
      limit 20
    ) s
  ),
  flows as (
    select coalesce(jsonb_agg(jsonb_build_object(
             'type', coalesce(s.event_type, ''),
             'event', coalesce(s.event_name, ''),
             'n7', s.n7, 'n30', s.n30
           ) order by s.n7 desc, s.n30 desc), '[]'::jsonb) as j
    from (
      select event_type, event_name,
             count(*) filter (where created_at >= now() - interval '7 days') as n7,
             count(*) as n30
      from public.app_telemetry
      where created_at >= now() - interval '30 days'
        and (event_type = 'feature' or event_name in
             ('kid_app_launch', 'kid_drawer_launch', 'kid_life_start', 'kid_life_done',
              'kid_reward_start', 'kid_reward_resume', 'kid_dorae_tap'))
      group by 1, 2
      order by n7 desc, n30 desc
      limit 30
    ) s
  ),
  anon_counts as (
    select
      (select count(distinct visit_id) from public.anon_telemetry where created_at >= (select d0 from k)) as visits_today,
      (select count(distinct visit_id) from public.anon_telemetry where created_at >= now() - interval '7 days') as visits_7d,
      (select count(distinct visit_id) from public.anon_telemetry where created_at >= now() - interval '30 days') as visits_30d,
      (select count(distinct visit_id) from public.anon_telemetry) as visits_all,
      (select count(*) from public.anon_telemetry where created_at >= (select d0 from k) and event_type = 'pageview') as views_today,
      (select count(*) from public.anon_telemetry where created_at >= now() - interval '7 days' and event_type = 'pageview') as views_7d,
      (select count(*) from public.anon_telemetry where created_at >= now() - interval '30 days' and event_type = 'pageview') as views_30d,
      (select count(*) from public.anon_telemetry where event_type = 'pageview') as views_all,
      (select min(created_at) from public.anon_telemetry) as first_at,
      (select max(created_at) from public.anon_telemetry) as last_at
  ),
  anon_daily as (
    select coalesce(jsonb_agg(jsonb_build_object(
             'day', s.day, 'visits', s.visits, 'views', s.views
           ) order by s.day), '[]'::jsonb) as j
    from (
      select to_char(created_at at time zone 'Asia/Seoul', 'YYYY-MM-DD') as day,
             count(distinct visit_id) as visits,
             count(*) filter (where event_type = 'pageview') as views
      from public.anon_telemetry
      where created_at >= now() - interval '30 days'
      group by 1
    ) s
  ),
  anon_pages as (
    select coalesce(jsonb_agg(jsonb_build_object(
             'page', coalesce(s.page, ''),
             'visits7', s.visits7, 'visits30', s.visits30,
             'views7', s.views7, 'views30', s.views30,
             'lastAt', to_char(s.last_at at time zone 'Asia/Seoul', 'MM-DD HH24:MI')
           ) order by s.visits30 desc, s.views30 desc), '[]'::jsonb) as j
    from (
      select page,
        count(distinct visit_id) filter (where created_at >= now() - interval '7 days') as visits7,
        count(distinct visit_id) as visits30,
        count(*) filter (where event_type = 'pageview' and created_at >= now() - interval '7 days') as views7,
        count(*) filter (where event_type = 'pageview') as views30,
        max(created_at) as last_at
      from public.anon_telemetry
      where created_at >= now() - interval '30 days'
      group by 1
    ) s
  ),
  anon_clicks as (
    select coalesce(jsonb_agg(jsonb_build_object(
             'page', coalesce(s.page, ''), 'event', coalesce(s.event_name, ''),
             'n7', s.n7, 'n30', s.n30,
             'lastAt', to_char(s.last_at at time zone 'Asia/Seoul', 'MM-DD HH24:MI')
           ) order by s.n30 desc), '[]'::jsonb) as j
    from (
      select page, event_name,
        count(*) filter (where created_at >= now() - interval '7 days') as n7,
        count(*) as n30,
        max(created_at) as last_at
      from public.anon_telemetry
      where event_type = 'click' and created_at >= now() - interval '30 days'
      group by 1, 2
      order by n30 desc
      limit 60
    ) s
  ),
  anon_kinds as (
    select coalesce(jsonb_agg(jsonb_build_object(
             'kind', coalesce(s.ua_kind, ''), 'n7', s.n7, 'n30', s.n30
           ) order by s.n30 desc), '[]'::jsonb) as j
    from (
      select ua_kind,
        count(distinct visit_id) filter (where created_at >= now() - interval '7 days') as n7,
        count(distinct visit_id) as n30
      from public.anon_telemetry
      where created_at >= now() - interval '30 days'
      group by 1
    ) s
  ),
  anon_langs as (
    select coalesce(jsonb_agg(jsonb_build_object(
             'lang', coalesce(s.lang, ''), 'n7', s.n7, 'n30', s.n30
           ) order by s.n30 desc), '[]'::jsonb) as j
    from (
      select lang,
        count(distinct visit_id) filter (where created_at >= now() - interval '7 days') as n7,
        count(distinct visit_id) as n30
      from public.anon_telemetry
      where created_at >= now() - interval '30 days'
      group by 1
    ) s
  ),
  anon_refs as (
    select coalesce(jsonb_agg(jsonb_build_object(
             'host', s.ref_host, 'n7', s.n7, 'n30', s.n30
           ) order by s.n30 desc), '[]'::jsonb) as j
    from (
      select ref_host,
        count(*) filter (where created_at >= now() - interval '7 days') as n7,
        count(*) as n30
      from public.anon_telemetry
      where event_type = 'pageview' and created_at >= now() - interval '30 days'
        and ref_host is not null and ref_host <> ''
      group by 1
      order by n30 desc
      limit 12
    ) s
  )
  select jsonb_build_object(
    'ok', true,
    'generatedAt', to_char(now() at time zone 'Asia/Seoul', 'YYYY-MM-DD HH24:MI:SS'),
    'generatedAtIso', to_char(now() at time zone 'Asia/Seoul', 'YYYY-MM-DD"T"HH24:MI:SS') || '+09:00',
    'days', v_days,
    'families', (c.j->>'families')::int,
    'familiesState', (c.j->>'families_state')::int,
    'members', (c.j->>'members')::int,
    'active', jsonb_build_object(
      'today', jsonb_build_object('families', (c.j->>'fam_today')::int, 'devices', (c.j->>'dev_today')::int),
      '7d',    jsonb_build_object('families', (c.j->>'fam_7d')::int,    'devices', (c.j->>'dev_7d')::int),
      '30d',   jsonb_build_object('families', (c.j->>'fam_30d')::int,   'devices', (c.j->>'dev_30d')::int),
      'devicesAll', (c.j->>'dev_all')::int
    ),
    'events', jsonb_build_object(
      'today', (c.j->>'events_today')::int,
      '7d',    (c.j->>'events_7d')::int,
      '30d',   (c.j->>'events_30d')::int,
      'all',   (c.j->>'events_all')::int
    ),
    'firstAt', coalesce(c.j->>'first_at', ''),
    'lastAt',  coalesce(c.j->>'last_at', ''),
    'activeDaily',    (select j from active_daily),
    'clicks',         (select j from clicks),
    'clickDaily',     (select j from click_daily),
    'clickEventDaily',(select j from click_days),
    'errors', jsonb_build_object(
      'total7',  (select coalesce(sum((x->>'n7')::int), 0)  from jsonb_array_elements((select j from err_ver)) x),
      'total30', (select coalesce(sum((x->>'n30')::int), 0) from jsonb_array_elements((select j from err_ver)) x),
      'byVersion', (select j from err_ver),
      'byName',    (select j from err_name),
      'recent',    (select j from err_recent)
    ),
    'versions', (select j from versions),
    'flows',    (select j from flows),
    'anon', jsonb_build_object(
      'today', jsonb_build_object('visits', ac.visits_today, 'views', ac.views_today),
      '7d',    jsonb_build_object('visits', ac.visits_7d,    'views', ac.views_7d),
      '30d',   jsonb_build_object('visits', ac.visits_30d,   'views', ac.views_30d),
      'all',   jsonb_build_object('visits', ac.visits_all,   'views', ac.views_all),
      'firstAt', coalesce(to_char(ac.first_at at time zone 'Asia/Seoul', 'MM-DD HH24:MI'), ''),
      'lastAt',  coalesce(to_char(ac.last_at at time zone 'Asia/Seoul', 'MM-DD HH24:MI'), ''),
      'daily',  (select j from anon_daily),
      'pages',  (select j from anon_pages),
      'clicks', (select j from anon_clicks),
      'kinds',  (select j from anon_kinds),
      'langs',  (select j from anon_langs),
      'refs',   (select j from anon_refs)
    )
  )
  into v_out
  from c cross join anon_counts ac;

  return v_out;
end;
$$;

revoke all on function public.byeol_admin_overview(int) from public, anon;
grant execute on function public.byeol_admin_overview(int) to authenticated;

comment on function public.byeol_admin_overview(int) is
  '별별 탐험대 관리자 통계 집계(관리자 이메일 전용, 42501 forbidden) — 2026-12-23 anon 추가';
