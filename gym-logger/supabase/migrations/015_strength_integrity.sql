-- RepGrade 1.4: ledertavlene stoler ikke lenger på tallene telefonen sender.
--
-- Styrkenivået regnes ut på telefonen fra kroppsvekten, som aldri forlater telefonen. Serveren kan derfor
-- ikke regne det ut selv, men den sjekker det:
--   1. score og tier_index tas aldri fra telefonen. De regnes ut på nytt her fra poengene per løft
--      (sterkeste løft i press, trekk og bein, snittet av de tre), samme formel som src/lib/strength.ts.
--   2. Poeng per løft (lift_scores): bare løftene som teller (ranked_lifts), 0–100, maskinløft høyst 59,9.
--   3. Bevis: et løft teller bare hvis det finnes i en delt økt (activities) de siste 30 dagene.
--   4. Troverdighet: poengene for et løft kan ikke være høyere enn det tyngste delte settet kunne gitt
--      selv for en svært lett person (45 kg, de rauseste standardene), og kan stige høyst 10 poeng per døgn.
--   5. «Fremgang»-tavla bruker serverens egen poenghistorikk (score_history), ikke nivået telefonen la i økta.
--   6. Urealistiske sets (over 600 kg eller over 100 reps) teller ikke i utfordringer.
-- Eldre app-versjoner som skriver score direkte får ingen feil: verdiene blir bare regnet ut på nytt.
-- Trygt å kjøre flere ganger.

-- ---------- Løftene som teller, med de rauseste standardene (kvinner) ----------
-- Speiler RANKED og STANDARDS[…].female i src/lib/strength.ts (sjekkes av src/lib/strengthSql.test.ts).
create table if not exists public.ranked_lifts (
  exercise_id text primary key,
  category text not null check (category in ('push', 'pull', 'legs')),
  factor numeric not null check (factor > 0),
  bw_load boolean not null default false,
  machine boolean not null default false,
  -- 1RM / kroppsvekt (omregnet til ankerløftet) ved poeng 10, 30, 50, 70, 85 og 98
  anchors numeric[] not null check (array_length(anchors, 1) = 6)
);
alter table public.ranked_lifts enable row level security;
revoke all on public.ranked_lifts from public, anon, authenticated;

insert into public.ranked_lifts (exercise_id, category, factor, bw_load, machine, anchors) values
  ('ex-benkpress', 'push', 1, false, false, '{0.3,0.5,0.8,1.15,1.5,1.85}'),
  ('ex-skrabenk', 'push', 0.85, false, false, '{0.3,0.5,0.8,1.15,1.5,1.85}'),
  ('ex-smal-benkpress', 'push', 0.9, false, false, '{0.3,0.5,0.8,1.15,1.5,1.85}'),
  ('ex-militaerpress', 'push', 1, false, false, '{0.2,0.35,0.5,0.7,0.95,1.2}'),
  ('ex-benkpress-med-manualer', 'push', 0.4, false, false, '{0.3,0.5,0.8,1.15,1.5,1.85}'),
  ('ex-skrabenk-med-manualer', 'push', 0.35, false, false, '{0.3,0.5,0.8,1.15,1.5,1.85}'),
  ('ex-pull-ups', 'pull', 1, true, false, '{0.9,1.0,1.15,1.4,1.65,1.95}'),
  ('ex-stangroing', 'pull', 1, false, false, '{0.3,0.5,0.75,1.05,1.35,1.7}'),
  ('ex-nedtrekk', 'pull', 0.95, false, true, '{0.9,1.0,1.15,1.4,1.65,1.95}'),
  ('ex-bicepscurl-med-manualer', 'pull', 1, false, false, '{0.06,0.09,0.14,0.2,0.26,0.33}'),
  ('ex-kneboy', 'legs', 1, false, false, '{0.5,0.8,1.2,1.7,2.3,2.8}'),
  ('ex-markloft', 'legs', 1, false, false, '{0.65,1.0,1.45,2.0,2.6,3.2}'),
  ('ex-rumensk-markloft', 'legs', 0.75, false, false, '{0.65,1.0,1.45,2.0,2.6,3.2}'),
  ('ex-sumo-markloft', 'legs', 1, false, false, '{0.65,1.0,1.45,2.0,2.6,3.2}'),
  ('ex-trap-bar-markloft', 'legs', 1.05, false, false, '{0.65,1.0,1.45,2.0,2.6,3.2}'),
  ('ex-bulgarsk-splittboy', 'legs', 0.3, false, false, '{0.5,0.8,1.2,1.7,2.3,2.8}'),
  ('ex-beinpress', 'legs', 2.4, false, true, '{0.5,0.8,1.2,1.7,2.3,2.8}'),
  ('ex-hack-squat', 'legs', 1.15, false, true, '{0.5,0.8,1.2,1.7,2.3,2.8}'),
  ('ex-beinspark', 'legs', 0.7, false, true, '{0.5,0.8,1.2,1.7,2.3,2.8}')
on conflict (exercise_id) do update set
  category = excluded.category, factor = excluded.factor, bw_load = excluded.bw_load, machine = excluded.machine, anchors = excluded.anchors;

-- ---------- Formelen (samme som scoreFromRatio i src/lib/strength.ts) ----------
create or replace function public.score_from_ratio(ratio numeric, a numeric[])
returns numeric language plpgsql immutable set search_path = '' as $$
declare s numeric[] := array[10, 30, 50, 70, 85, 98];
begin
  if ratio is null or ratio <= 0 then return 0; end if;
  if ratio <= a[1] then return ratio / a[1] * s[1]; end if;
  for i in 2..6 loop
    if ratio <= a[i] then return s[i - 1] + (ratio - a[i - 1]) / (a[i] - a[i - 1]) * (s[i] - s[i - 1]); end if;
  end loop;
  return least(100, s[6] + (ratio - a[6]) * (s[6] - s[5]) / (a[6] - a[5]));
end $$;

-- Sets i delte økter for én øvelse (arbeidssett, tall som er tall).
create or replace function public.shared_sets(u uuid, ex text, since timestamptz default '-infinity')
returns table (weight numeric, reps numeric)
language sql stable security definer set search_path = '' as $$
  select (s ->> 'weight')::numeric, (s ->> 'reps')::numeric
  from public.activities a,
       jsonb_array_elements(case when jsonb_typeof(a.data -> 'exercises') = 'array' then a.data -> 'exercises' else '[]'::jsonb end) e,
       jsonb_array_elements(case when jsonb_typeof(e -> 'sets') = 'array' then e -> 'sets' else '[]'::jsonb end) s
  where a.user_id = u and a.started_at >= since
    and e ->> 'exercise_id' = ex
    and jsonb_typeof(s -> 'weight') = 'number' and jsonb_typeof(s -> 'reps') = 'number'
    and coalesce(s ->> 'set_type', 'normal') <> 'warmup';
$$;

/* Er løftet trent i en delt økt de siste 30 dagene (minst én rep)? */
create or replace function public.shared_recently(u uuid, ex text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.shared_sets(u, ex, now() - interval '30 days') x where x.reps >= 1);
$$;

/* Høyeste troverdige poeng for et løft: det tyngste delte settet (1–10 reps, høyst 600 kg) for en person på 45 kg
   med de rauseste standardene. null når serveren ikke har sett løftet i en delt økt. */
create or replace function public.max_lift_score(u uuid, ex text)
returns numeric language plpgsql stable security definer set search_path = '' as $$
declare r public.ranked_lifts; best numeric; bw constant numeric := 45;
begin
  select * into r from public.ranked_lifts where exercise_id = ex;
  if not found then return null; end if;
  select max((case when r.bw_load then bw + x.weight else x.weight end)
             * (case when x.reps = 1 then 1 else 1 + x.reps / 30 end) / bw / r.factor)
    into best
  from public.shared_sets(u, ex) x
  where x.reps between 1 and 10 and x.weight between 0 and 600 and (r.bw_load or x.weight > 0);
  if best is null then return null; end if;
  return case when r.machine then least(59.9, public.score_from_ratio(best, r.anchors)) else public.score_from_ratio(best, r.anchors) end;
end $$;

-- ---------- Vakta på den sosiale profilen ----------
alter table public.social_profiles add column if not exists lift_baseline jsonb not null default '{}'::jsonb;
alter table public.social_profiles add column if not exists baseline_at timestamptz;
alter table public.social_profiles drop constraint if exists social_profiles_lift_scores_size;
alter table public.social_profiles add constraint social_profiles_lift_scores_size check (pg_column_size(lift_scores) < 4000);

create or replace function public.social_strength_guard()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  k text; v jsonb; s numeric; cap numeric; prev numeric; r public.ranked_lifts;
  clean jsonb := '{}'::jsonb; cat jsonb := '{}'::jsonb; total numeric;
  base jsonb; base_at timestamptz;
begin
  if tg_op = 'UPDATE' then
    -- Ingen endring i styrketallene (f.eks. nytt navn): behold alt som det var.
    if new.lift_scores is not distinct from old.lift_scores and new.score is not distinct from old.score
       and new.tier_index is not distinct from old.tier_index
       and current_setting('repgrade.recheck_strength', true) is distinct from 'on' then
      new.lift_baseline := old.lift_baseline;
      new.baseline_at := old.baseline_at;
      return new;
    end if;
    -- Utgangspunktet for «høyst 10 poeng per døgn»: verdiene da døgnet startet.
    base := old.lift_baseline;
    base_at := old.baseline_at;
    if base_at is null or base_at < now() - interval '24 hours' then
      base := coalesce(old.lift_scores, '{}'::jsonb);
      base_at := now();
    end if;
  else
    base := '{}'::jsonb;
    base_at := now();
  end if;

  if jsonb_typeof(new.lift_scores) = 'object' then
    -- Bare nøkler som er løft som teller (høyst 19), uansett hvor mye annet som sendes.
    for k, v in select j.key, j.value from jsonb_each(new.lift_scores) j where j.key in (select exercise_id from public.ranked_lifts) loop
      select * into r from public.ranked_lifts where exercise_id = k;
      if not found or jsonb_typeof(v) <> 'number' then continue; end if;
      if not public.shared_recently(new.user_id, k) then continue; end if;
      cap := public.max_lift_score(new.user_id, k);
      if cap is null then continue; end if;
      s := least(greatest((v #>> '{}')::numeric, 0), 100, cap);
      if r.machine then s := least(s, 59.9); end if;
      prev := (base ->> k)::numeric;
      if prev is not null then s := least(s, prev + 10); end if;
      s := round(s, 1);
      clean := clean || jsonb_build_object(k, s);
      cat := cat || jsonb_build_object(r.category, greatest(coalesce((cat ->> r.category)::numeric, 0), s));
    end loop;
  end if;

  new.lift_scores := clean;
  new.lift_baseline := base;
  new.baseline_at := base_at;
  if clean = '{}'::jsonb then
    new.score := null;
    new.tier_index := null;
  else
    total := (coalesce((cat ->> 'push')::numeric, 0) + coalesce((cat ->> 'pull')::numeric, 0) + coalesce((cat ->> 'legs')::numeric, 0)) / 3;
    new.score := round(total, 1);
    new.tier_index := least(9, greatest(0, floor(total / 10)))::smallint;
  end if;
  return new;
end $$;
-- Kjører etter social_profile_rules (triggere kjøres i navnerekkefølge).
drop trigger if exists social_strength_guard on public.social_profiles;
create trigger social_strength_guard before insert or update on public.social_profiles
  for each row execute function public.social_strength_guard();

-- ---------- Poenghistorikk (til «Fremgang») ----------
create table if not exists public.score_history (
  user_id uuid not null references auth.users(id) on delete cascade,
  at timestamptz not null default clock_timestamp(),
  score numeric not null,
  primary key (user_id, at)
);
alter table public.score_history enable row level security;
revoke all on public.score_history from public, anon, authenticated;

create or replace function public.record_score()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.score is not null and (tg_op = 'INSERT' or new.score is distinct from old.score) then
    insert into public.score_history (user_id, at, score) values (new.user_id, clock_timestamp(), new.score) on conflict do nothing;
  end if;
  return null;
end $$;
drop trigger if exists social_score_history on public.social_profiles;
create trigger social_score_history after insert or update on public.social_profiles
  for each row execute function public.record_score();

-- ---------- Tavlene: «Fremgang» fra serverens historikk ----------
create or replace function public.leaderboard(board text, scope text default 'all', exercise text default null,
                                              since timestamptz default date_trunc('month', now()), lim integer default 50)
returns table (rank bigint, user_id uuid, handle text, display_name text, color text, tier_index smallint, value numeric)
language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
declare me uuid := auth.uid();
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
  ), scored as (
    select p.user_id, p.handle, p.display_name, p.color, p.tier_index,
      case board
        when 'level' then p.score
        when 'lift' then (p.lift_scores ->> exercise)::numeric
        when 'workouts' then (select count(*)::numeric from public.activities a where a.user_id = p.user_id and a.started_at >= since)
        when 'gain' then p.score - coalesce(
          (select h.score from public.score_history h where h.user_id = p.user_id and h.at < since order by h.at desc limit 1),
          (select h.score from public.score_history h where h.user_id = p.user_id and h.at >= since order by h.at asc limit 1))
      end as v
    from pool p
  )
  select rank() over (order by s.v desc), s.user_id, s.handle, s.display_name, s.color, s.tier_index, round(s.v, 1)
  from scored s where s.v is not null and s.v > 0
  order by s.v desc, s.display_name
  limit least(greatest(lim, 1), 200);
end $$;

create or replace function public.board_values(board text, since timestamptz, until timestamptz)
returns table (user_id uuid, tier_index smallint, value numeric)
language sql stable security definer set search_path = '' as $$
  select p.user_id, p.tier_index,
    case board
      when 'level' then p.score
      when 'workouts' then (select count(*)::numeric from public.activities a where a.user_id = p.user_id and a.started_at >= since and a.started_at < until)
      when 'gain' then p.score - coalesce(
        (select h.score from public.score_history h where h.user_id = p.user_id and h.at < since order by h.at desc limit 1),
        (select h.score from public.score_history h where h.user_id = p.user_id and h.at >= since and h.at < until order by h.at asc limit 1))
    end
  from public.social_profiles p
  where p.active and p.visibility >= 2 and p.tier_index is not null;
$$;

-- ---------- Utfordringer: urealistiske sets (over 600 kg / 100 reps) teller ikke ----------
create or replace function public.heaviest(d jsonb, ex text)
returns numeric language sql immutable set search_path = '' as $$
  select max((s ->> 'weight')::numeric)
  from jsonb_array_elements(coalesce(d -> 'exercises', '[]'::jsonb)) e,
       jsonb_array_elements(coalesce(e -> 'sets', '[]'::jsonb)) s
  where e ->> 'exercise_id' = ex and coalesce(e ->> 'kind', 'weight') = 'weight'
    and coalesce((s ->> 'reps')::numeric, 0) between 1 and 100 and coalesce(s ->> 'set_type', 'normal') <> 'warmup'
    and (s ->> 'weight')::numeric > 0 and (s ->> 'weight')::numeric <= 600;
$$;

-- ---------- Tilgang: alt over er internt (kalles av triggere og tavlene) ----------
do $$
declare f text;
begin
  foreach f in array array['score_from_ratio(numeric, numeric[])', 'shared_sets(uuid, text, timestamptz)', 'shared_recently(uuid, text)',
                           'max_lift_score(uuid, text)', 'social_strength_guard()', 'record_score()'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
  end loop;
  execute 'revoke all on function public.leaderboard(text, text, text, timestamptz, integer) from public, anon';
  execute 'grant execute on function public.leaderboard(text, text, text, timestamptz, integer) to authenticated';
  execute 'revoke all on function public.board_values(text, timestamptz, timestamptz) from public, anon, authenticated';
end $$;

-- ---------- Sjekk alle eksisterende profiler på nytt (verdier som ikke holder, justeres ned) ----------
do $$
begin
  perform set_config('repgrade.recheck_strength', 'on', true);
  update public.social_profiles set lift_scores = lift_scores;
  perform set_config('repgrade.recheck_strength', 'off', true);
end $$;
