-- Månedstall for ledertavlene (019_board_aggregates.sql). Kjøres av scripts/test-db.sh. Alt rulles tilbake til slutt.
--   B  ser tavlene (nivå 2)   C  åpen (nivå 3)
\set B '70000000-0000-0000-0000-00000000000b'
\set C '70000000-0000-0000-0000-00000000000c'

begin;
insert into auth.users (id) select unnest(array[:'B', :'C']::uuid[]);
insert into public.profiles (id, user_id, updated_at, social) select u::text, u, now(), 1 from unnest(array[:'B', :'C']::uuid[]) u;
set session_replication_role = replica;
insert into public.social_profiles (user_id, handle, display_name, visibility, is_16_plus, tier_index, score) values
  (:'B', 'bea', 'Bea', 2, true, 3, 30), (:'C', 'carl', 'Carl', 3, true, 4, 40);
set session_replication_role = origin;

-- Økter: denne måneden, forrige måned, og én økt to timer før månedsstart (UTC)
create temp table m as select (date_trunc('month', now() at time zone 'UTC') at time zone 'UTC') as start;
grant select on m to authenticated;
insert into public.activities (user_id, id, started_at, ended_at, data)
select :'C', 'w' || i, (select start from m) + make_interval(hours => i), (select start from m) + make_interval(hours => i + 1), jsonb_build_object('volume_kg', 1000)
from generate_series(1, 3) i;
insert into public.activities (user_id, id, started_at, ended_at, data) values
  (:'C', 'old', (select start from m) - interval '10 days', (select start from m) - interval '10 days', '{"volume_kg": 500}'),
  (:'C', 'eve', (select start from m) - interval '2 hours', (select start from m) - interval '1 hour', '{}'),
  (:'B', 'b1', (select start from m) + interval '1 hour', (select start from m) + interval '2 hours', '{"volume_kg": "x"}');

select test.ok((select workouts = 3 and volume = 3000 from public.activity_months where user_id = :'C' and month = (select start from m)::date), 'månedstall: 3 økter, 3000 kg');
select test.ok((select workouts = 2 and volume = 500 from public.activity_months where user_id = :'C' and month = public.utc_month((select start from m) - interval '1 day')), 'forrige måned: 2 økter');
select test.ok((select volume = 0 from public.activity_months where user_id = :'B'), 'ugyldig volum teller som 0');

update public.activities set started_at = (select start from m) - interval '20 days' where user_id = :'C' and id = 'w1';
select test.ok((select workouts from public.activity_months where user_id = :'C' and month = (select start from m)::date) = 2, 'flyttet økt flyttes mellom måneder');
delete from public.activities where user_id = :'C' and id = 'w2';
select test.ok((select workouts = 1 and volume = 1000 from public.activity_months where user_id = :'C' and month = (select start from m)::date), 'slettet økt trekkes fra');
insert into public.activities (user_id, id, started_at, ended_at, data) values
  (:'C', 'w2', (select start from m) + interval '2 hours', (select start from m) + interval '3 hours', '{}');

set role authenticated;
select set_config('request.jwt.claim.sub', :'B', false);
-- Samme svar fra månedstall (justert) og fra rå telling
select test.ok((select value from public.leaderboard('workouts', 'all', null, (select start from m)) where handle = 'carl') = 2, 'økter fra UTC-månedsstart: 2');
select test.ok((select value from public.leaderboard('workouts', 'all', null, (select start from m) - interval '3 hours') where handle = 'carl') = 3,
               'lokal midnatt før UTC-start (Norge): tar med kveldsøkta');
select test.ok((select value from public.leaderboard('workouts', 'all', null, (select start from m) + interval '150 minutes') where handle = 'carl') = 1,
               'lokal midnatt etter UTC-start: trekker fra øktene før');
select test.ok((select value from public.leaderboard('workouts', 'all', null, (select start from m) - interval '15 days') where handle = 'carl') = 4,
               'andre tidspunkter: vanlig telling');
reset role;

-- Poeng per måned
alter table public.social_profiles disable trigger social_strength_guard;
update public.social_profiles set score = 35 where user_id = :'B';
update public.social_profiles set score = 38 where user_id = :'B';
select test.ok((select start_score = 30 and end_score = 38 from public.score_months where user_id = :'B' and month = public.utc_month(now())),
               'månedens start = poenget før første endring, slutt = siste');
update public.social_profiles set display_name = 'Bea B' where user_id = :'B';
select test.ok((select end_score from public.score_months where user_id = :'B' and month = public.utc_month(now())) = 38, 'andre endringer rører ikke poengene');
alter table public.social_profiles enable trigger social_strength_guard;

set role authenticated;
select set_config('request.jwt.claim.sub', :'B', false);
select test.ok((select value from public.leaderboard('gain', 'all', null, (select start from m))) = 8, 'fremgang denne måneden: 38 − 30');
select test.ok(test.n($q$select * from public.leaderboard('gain') where handle = 'carl'$q$) = 0, 'uten endring: ingen fremgang');
reset role;

select test.ok((select value from public.board_values('gain', (select start from m), (select start from m) + interval '1 month') where user_id = :'B') = 8, 'merker: fremgang i måneden');
select test.ok((select value from public.board_values('workouts', (select start from m), (select start from m) + interval '1 month') where user_id = :'C') = 2, 'merker: økter i måneden');
set role authenticated;
select test.fails('select * from public.activity_months', 'månedstall kan ikke leses direkte', 'permission denied');
select test.fails('select * from public.score_months', 'poengmåneder kan ikke leses direkte', 'permission denied');
reset role;

-- Oppbyggingen fra eksisterende data gir samme tall som triggerne
create temp table before as select * from public.activity_months;
create temp table sbefore as select * from public.score_months;
\ir ../migrations/019_board_aggregates.sql
select test.ok(not exists (select * from before except select * from public.activity_months)
               and not exists (select * from public.activity_months except select * from before), 'ny opptelling gir samme økttall');
select test.ok(not exists (select * from sbefore except select * from public.score_months), 'å kjøre migrasjonen på nytt beholder poengmånedene');

rollback;
