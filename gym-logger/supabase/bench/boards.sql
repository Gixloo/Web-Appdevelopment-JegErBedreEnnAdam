-- Ytelsestest for ledertavlene med ~10 000 brukere (019_board_aggregates.sql). Ikke en del av vanlige tester.
--   BENCH=1 bash scripts/test-db.sh
-- Sammenligner tavla før 019 (kopi under, pg_temp.old_board) med den nye. Alt rulles tilbake til slutt.
\set users 10000
\set per_user 40

begin;
set session_replication_role = replica;
insert into auth.users (id) select ('b0000000-0000-0000-0000-' || lpad(to_hex(i), 12, '0'))::uuid from generate_series(1, :users) i;
insert into public.profiles (id, user_id, updated_at, social) select id::text, id, now(), 1 from auth.users where id::text like 'b0000000-%';
insert into public.social_profiles (user_id, handle, display_name, visibility, is_16_plus, tier_index, score)
select id, 'u' || substr(id::text, 25), 'User ' || substr(id::text, 25), 2 + (random() < 0.3)::int, true, (random() * 9)::int, round((random() * 90)::numeric, 1)
from auth.users where id::text like 'b0000000-%';
-- 40 økter per bruker spredt over 120 dager (400 000 rader)
insert into public.activities (user_id, id, started_at, ended_at, data)
select id, 'w' || g, t, t + interval '1 hour', jsonb_build_object('volume_kg', (random() * 8000)::int)
from (select u.id, g, now() - random() * interval '120 days' as t
      from auth.users u, generate_series(1, :per_user) g where u.id::text like 'b0000000-%') x;
-- Poenghistorikk: 6 endringer per bruker over 120 dager
insert into public.score_history (user_id, at, score)
select u.id, now() - random() * interval '120 days', round((random() * 90)::numeric, 1)
from auth.users u, generate_series(1, 6) where u.id::text like 'b0000000-%' on conflict do nothing;
update public.social_profiles p set score = (select h.score from public.score_history h where h.user_id = p.user_id order by h.at desc limit 1)
where p.user_id::text like 'b0000000-%';
set session_replication_role = origin;
\ir ../migrations/019_board_aggregates.sql
analyze;

create function pg_temp.old_board(board text, since timestamptz)
returns table (user_id uuid, value numeric) language sql stable as $$
  with scored as (
    select p.user_id,
      case board
        when 'workouts' then (select count(*)::numeric from public.activities a where a.user_id = p.user_id and a.started_at >= since)
        when 'gain' then p.score - coalesce(
          (select h.score from public.score_history h where h.user_id = p.user_id and h.at < since order by h.at desc limit 1),
          (select h.score from public.score_history h where h.user_id = p.user_id and h.at >= since order by h.at asc limit 1))
      end as v
    from public.social_profiles p
    where p.active and p.visibility >= 2 and not public.is_blocked(auth.uid(), p.user_id)
  )
  select s.user_id, round(s.v, 1) from scored s where s.v is not null and s.v > 0 order by s.v desc limit 50;
$$;

select set_config('request.jwt.claim.sub', (select min(id::text) from auth.users where id::text like 'b0000000-%'), false);
create temp table bench_since as select date_trunc('month', now()) - interval '1 hour' as since;

create function pg_temp.ms(q text) returns numeric language plpgsql as $$
declare t0 timestamptz; best numeric := 1e9;
begin
  for i in 1..5 loop
    t0 := clock_timestamp();
    execute q;
    best := least(best, extract(epoch from clock_timestamp() - t0) * 1000);
  end loop;
  return round(best, 1);
end $$;

\echo
\echo 'Beste av 5 kjøringer (ms), 10 000 brukere, 400 000 økter. since = lokal månedsstart (Norge).'
select b as tavle,
  pg_temp.ms(format('select * from pg_temp.old_board(%L, %L)', b, (select since from bench_since))) as "før 019",
  pg_temp.ms(format('select * from public.leaderboard(%L, %L, null, %L)', b, 'all', (select since from bench_since))) as "etter 019"
from unnest(array['workouts', 'gain']) b;

\echo 'Samme topp 50 før og etter? (since = UTC-månedsstart, så begge regner på nøyaktig samme periode)'
select b as tavle,
  (select array_agg(o.value order by o.value desc) from pg_temp.old_board(b, date_trunc('month', now())) o)
  = (select array_agg(n.value order by n.value desc) from public.leaderboard(b, 'all', null, date_trunc('month', now())) n) as lik
from unnest(array['workouts', 'gain']) b;

\echo 'Plan for den nye tavla (økter):'
load 'auto_explain';
set auto_explain.log_min_duration = 0;
set auto_explain.log_analyze = on;
set auto_explain.log_nested_statements = on;
set auto_explain.log_timing = off;
set client_min_messages = log;
select count(*) from public.leaderboard('workouts', 'all', null, (select since from bench_since));
set client_min_messages = warning;
rollback;
