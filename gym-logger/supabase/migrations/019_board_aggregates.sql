-- RepGrade 1.4: ledertavlene tåler mange brukere.
--
-- «Flest økter» og «Fremgang» talte før økter og slo opp poeng for hver profil, før LIMIT. Nå leser de små
-- månedstabeller som holdes oppdatert av triggere:
--   activity_months (bruker, måned): antall delte økter og volum
--   score_months    (bruker, måned): poeng ved månedens start (før første endring) og siste poeng i måneden
-- Månedene er UTC-måneder. Appen ber om «denne måneden» fra lokal midnatt (f.eks. 23.00 UTC dagen før i Norge),
-- så tavla bruker månedens tall og retter for de få timene imellom. For andre tidspunkter brukes den gamle måten.
-- Bygger på 015 (score_history). Trygt å kjøre flere ganger.

create table if not exists public.activity_months (
  user_id uuid not null references auth.users(id) on delete cascade,
  month date not null,
  workouts integer not null default 0,
  volume numeric not null default 0,
  primary key (month, user_id)
);
alter table public.activity_months enable row level security;
revoke all on public.activity_months from public, anon, authenticated;

create table if not exists public.score_months (
  user_id uuid not null references auth.users(id) on delete cascade,
  month date not null,
  start_score numeric,
  end_score numeric,
  primary key (month, user_id)
);
alter table public.score_months enable row level security;
revoke all on public.score_months from public, anon, authenticated;

create or replace function public.utc_month(t timestamptz)
returns date language sql immutable set search_path = '' as $$
  select (date_trunc('month', t at time zone 'UTC'))::date;
$$;

create or replace function public.activity_volume(d jsonb)
returns numeric language sql immutable set search_path = '' as $$
  select case when jsonb_typeof(d -> 'volume_kg') = 'number' then (d ->> 'volume_kg')::numeric else 0 end;
$$;

-- ---------- Økter per måned ----------
create or replace function public.track_activity_months()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op in ('UPDATE', 'DELETE') then
    update public.activity_months set workouts = workouts - 1, volume = volume - public.activity_volume(old.data)
    where user_id = old.user_id and month = public.utc_month(old.started_at);
  end if;
  if tg_op in ('INSERT', 'UPDATE') then
    insert into public.activity_months (user_id, month, workouts, volume)
    values (new.user_id, public.utc_month(new.started_at), 1, public.activity_volume(new.data))
    on conflict (month, user_id) do update set workouts = public.activity_months.workouts + 1, volume = public.activity_months.volume + excluded.volume;
  end if;
  return null;
end $$;
drop trigger if exists activities_months on public.activities;
create trigger activities_months after insert or update or delete on public.activities
  for each row execute function public.track_activity_months();

-- ---------- Poeng per måned (i tillegg til score_history fra 015) ----------
create or replace function public.record_score()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.score is not null and (tg_op = 'INSERT' or new.score is distinct from old.score) then
    insert into public.score_history (user_id, at, score) values (new.user_id, clock_timestamp(), new.score) on conflict do nothing;
    -- Første endring i måneden: poenget før endringen er startpunktet (eller det nye, om det ikke fantes noe før).
    insert into public.score_months (user_id, month, start_score, end_score)
    values (new.user_id, public.utc_month(now()), case when tg_op = 'UPDATE' then coalesce(old.score, new.score) else new.score end, new.score)
    on conflict (month, user_id) do update set end_score = excluded.end_score;
  end if;
  return null;
end $$;

-- ---------- Bygg tabellene fra det som finnes (øktene telles alltid på nytt, så de aldri kommer ut av takt) ----------
do $$
begin
  delete from public.activity_months;
  insert into public.activity_months (user_id, month, workouts, volume)
  select a.user_id, public.utc_month(a.started_at), count(*), sum(public.activity_volume(a.data))
  from public.activities a group by 1, 2;

  -- Poengmånedene bygges bare der de mangler: triggeren vet poenget før endringen, som historikken ikke alltid har.
  insert into public.score_months (user_id, month, start_score, end_score)
  select h.user_id, h.m,
    coalesce((select p.score from public.score_history p where p.user_id = h.user_id and p.at < h.m order by p.at desc limit 1), h.first_score),
    h.last_score
  from (
    select distinct on (user_id, public.utc_month(at)) user_id, public.utc_month(at) as m,
      first_value(score) over w as first_score, last_value(score) over w as last_score
    from public.score_history
    window w as (partition by user_id, public.utc_month(at) order by at rows between unbounded preceding and unbounded following)
  ) h
  on conflict (month, user_id) do nothing;
end $$;

-- ---------- Tavlene ----------
create or replace function public.leaderboard(board text, scope text default 'all', exercise text default null,
                                              since timestamptz default date_trunc('month', now()), lim integer default 50)
returns table (rank bigint, user_id uuid, handle text, display_name text, color text, tier_index smallint, value numeric)
language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
declare
  me uuid := auth.uid();
  -- Nærmeste UTC-månedsstart; «justert» når `since` er innen 14 timer fra den (lokal midnatt den 1.).
  m timestamptz := (public.utc_month(since + interval '14 hours'))::timestamp at time zone 'UTC';
  aligned boolean := abs(extract(epoch from since - m)) <= 14 * 3600;
begin
  if not exists (select 1 from public.social_profiles where user_id = me and active and visibility >= 2) then
    raise exception 'ledertavler krever nivå 2 eller 3';
  end if;
  return query
  with pool as (
    select p.* from public.social_profiles p
    where p.active and p.visibility >= 2 and not public.is_blocked(me, p.user_id)
      and (scope = 'all' or p.user_id = me
           or (scope = 'tier' and p.tier_index = (select mine.tier_index from public.social_profiles mine where mine.user_id = me))
           or (scope = 'following' and exists (select 1 from public.follows f where f.follower = me and f.followee = p.user_id and f.status = 'accepted')))
  ),
  -- Økter: månedstallet, pluss/minus øktene mellom `since` og UTC-månedsstarten
  wk as (select am.user_id, am.workouts from public.activity_months am where board = 'workouts' and aligned and am.month = m::date),
  corr as (
    select a.user_id, (case when since < m then 1 else -1 end) * count(*) as c
    from public.activities a
    where board = 'workouts' and aligned and a.started_at >= least(since, m) and a.started_at < greatest(since, m)
    group by a.user_id
  ),
  raw as (select a.user_id, count(*) as n from public.activities a where board = 'workouts' and not aligned and a.started_at >= since group by a.user_id),
  sm as (select s.user_id, s.start_score from public.score_months s where board = 'gain' and aligned and s.month = m::date),
  scored as (
    select p.user_id, p.handle, p.display_name, p.color, p.tier_index,
      case board
        when 'level' then p.score
        when 'lift' then (p.lift_scores ->> exercise)::numeric
        when 'workouts' then
          case when aligned then coalesce(wk.workouts, 0) + coalesce(corr.c, 0) else coalesce(raw.n, 0) end::numeric
        when 'gain' then
          case when aligned then p.score - sm.start_score
          else p.score - coalesce(
            (select h.score from public.score_history h where h.user_id = p.user_id and h.at < since order by h.at desc limit 1),
            (select h.score from public.score_history h where h.user_id = p.user_id and h.at >= since order by h.at asc limit 1)) end
      end as v
    from pool p
    left join wk on wk.user_id = p.user_id
    left join corr on corr.user_id = p.user_id
    left join raw on raw.user_id = p.user_id
    left join sm on sm.user_id = p.user_id
  )
  select rank() over (order by s.v desc), s.user_id, s.handle, s.display_name, s.color, s.tier_index, round(s.v, 1)
  from scored s where s.v is not null and s.v > 0
  order by s.v desc, s.display_name
  limit least(greatest(lim, 1), 200);
end $$;

-- Månedens merker: alltid hele UTC-måneder
create or replace function public.board_values(board text, since timestamptz, until timestamptz)
returns table (user_id uuid, tier_index smallint, value numeric)
language sql stable security definer set search_path = '' as $$
  select p.user_id, p.tier_index,
    case board
      when 'level' then p.score
      when 'workouts' then coalesce((select am.workouts from public.activity_months am where am.user_id = p.user_id and am.month = public.utc_month(since)), 0)::numeric
      -- Fremgang i måneden: siste poeng i måneden minus poenget før første endring
      when 'gain' then (select s.end_score - s.start_score from public.score_months s where s.user_id = p.user_id and s.month = public.utc_month(since))
    end
  from public.social_profiles p
  where p.active and p.visibility >= 2 and p.tier_index is not null;
$$;

do $$
declare f text;
begin
  foreach f in array array['utc_month(timestamptz)', 'activity_volume(jsonb)', 'track_activity_months()', 'record_score()'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
  end loop;
  execute 'revoke all on function public.board_values(text, timestamptz, timestamptz) from public, anon, authenticated';
  execute 'grant execute on function public.leaderboard(text, text, text, timestamptz, integer) to authenticated';
end $$;
