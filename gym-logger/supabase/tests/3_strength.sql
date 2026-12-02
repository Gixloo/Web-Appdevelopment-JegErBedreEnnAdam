-- Styrketallene sjekkes av serveren (015_strength_integrity.sql). Kjøres av scripts/test-db.sh. Alt rulles tilbake.
--
--   P  vanlig bruker (Ledertavler)      Q  prøver å jukse
\set P '30000000-0000-0000-0000-000000000001'
\set Q '30000000-0000-0000-0000-000000000002'

begin;
insert into auth.users (id) select unnest(array[:'P', :'Q']::uuid[]);
insert into public.profiles (id, user_id, updated_at, social) select u::text, u, now(), 1 from unnest(array[:'P', :'Q']::uuid[]) u;

-- ===== Formelen er den samme som i appen (tilfellene ligger i supabase/tests/fixtures/score-from-ratio.json) =====
select test.ok(round(public.score_from_ratio(0, '{0.3,0.5,0.8,1.15,1.5,1.85}'), 3) = 0
  and round(public.score_from_ratio(0.15, '{0.3,0.5,0.8,1.15,1.5,1.85}'), 3) = 5
  and round(public.score_from_ratio(0.3, '{0.3,0.5,0.8,1.15,1.5,1.85}'), 3) = 10
  and round(public.score_from_ratio(0.42, '{0.3,0.5,0.8,1.15,1.5,1.85}'), 3) = 22
  and round(public.score_from_ratio(0.8, '{0.3,0.5,0.8,1.15,1.5,1.85}'), 3) = 50
  and round(public.score_from_ratio(1, '{0.3,0.5,0.8,1.15,1.5,1.85}'), 3) = 61.429
  and round(public.score_from_ratio(1.5, '{0.3,0.5,0.8,1.15,1.5,1.85}'), 3) = 85
  and round(public.score_from_ratio(1.85, '{0.3,0.5,0.8,1.15,1.5,1.85}'), 3) = 98
  and round(public.score_from_ratio(2.3, '{0.3,0.5,0.8,1.15,1.5,1.85}'), 3) = 100
  and round(public.score_from_ratio(4, '{0.3,0.5,0.8,1.15,1.5,1.85}'), 3) = 100
  and round(public.score_from_ratio(0.25, '{0.5,0.8,1.2,1.7,2.3,2.8}'), 3) = 5
  and round(public.score_from_ratio(0.65, '{0.5,0.8,1.2,1.7,2.3,2.8}'), 3) = 20
  and round(public.score_from_ratio(1.2, '{0.5,0.8,1.2,1.7,2.3,2.8}'), 3) = 50
  and round(public.score_from_ratio(2, '{0.5,0.8,1.2,1.7,2.3,2.8}'), 3) = 77.5
  and round(public.score_from_ratio(2.8, '{0.5,0.8,1.2,1.7,2.3,2.8}'), 3) = 98
  and round(public.score_from_ratio(3.5, '{0.5,0.8,1.2,1.7,2.3,2.8}'), 3) = 100
  and round(public.score_from_ratio(0.05, '{0.06,0.09,0.14,0.2,0.26,0.33}'), 3) = 8.333
  and round(public.score_from_ratio(0.12, '{0.06,0.09,0.14,0.2,0.26,0.33}'), 3) = 42
  and round(public.score_from_ratio(0.3, '{0.06,0.09,0.14,0.2,0.26,0.33}'), 3) = 92.429
  and round(public.score_from_ratio(0.5, '{0.06,0.09,0.14,0.2,0.26,0.33}'), 3) = 100
  and round(public.score_from_ratio(1, '{0.9,1,1.15,1.4,1.65,1.95}'), 3) = 30
  and round(public.score_from_ratio(1.3, '{0.9,1,1.15,1.4,1.65,1.95}'), 3) = 62
  and round(public.score_from_ratio(2.5, '{0.9,1,1.15,1.4,1.65,1.95}'), 3) = 100,
  'score_from_ratio gir det samme som scoreFromRatio i appen');

set role authenticated;
create or replace function pg_temp.as_user(u uuid) returns void language sql as $$ select set_config('request.jwt.claim.sub', u::text, false) $$;
-- En delt økt med sets (weight × reps) for én øvelse, `days` dager siden.
create or replace function pg_temp.workout(u uuid, id text, ex text, kind text, sets jsonb, days int default 0) returns void language sql as $$
  insert into public.activities (user_id, id, started_at, ended_at, data)
  values (u, id, now() - make_interval(days => days) - interval '1 hour', now() - make_interval(days => days),
          jsonb_build_object('volume_kg', 1, 'exercises', jsonb_build_array(jsonb_build_object('exercise_id', ex, 'kind', kind, 'sets', sets))))
$$;

-- ===== Uten delte økter teller ingenting =====
select pg_temp.as_user(:'P');
insert into public.social_profiles (user_id, handle, display_name, visibility, is_16_plus, tier_index, score, lift_scores)
values (:'P', 'per_p', 'Per', 2, true, 9, 99, '{"ex-benkpress": 99}');
select test.ok((select score is null and tier_index is null and lift_scores = '{}'::jsonb from public.social_profiles where user_id = auth.uid()),
  'ny profil: nivå og poeng fra telefonen ignoreres uten delte økter');

-- ===== Med en delt økt: poengene godtas, nivået regnes ut av serveren =====
select pg_temp.workout(:'P', 'p1', 'ex-benkpress', 'weight', '[{"weight": 100, "reps": 5, "set_type": "normal"}, {"weight": 200, "reps": 1, "set_type": "warmup"}]');
update public.social_profiles set lift_scores = '{"ex-benkpress": 60, "ex-kneboy": 50, "ex-finnes-ikke": 99}', score = 100, tier_index = 9 where user_id = auth.uid();
select test.ok((select lift_scores = '{"ex-benkpress": 60}'::jsonb from public.social_profiles where user_id = auth.uid()),
  'bare løft som teller og som finnes i en delt økt (knebøy uten økt og ukjente løft fjernes)');
select test.ok((select score = 20 and tier_index = 2 from public.social_profiles where user_id = auth.uid()),
  'nivået regnes ut av serveren: (60 + 0 + 0) / 3 = 20, nivå 2 (ikke 100 og 9 fra telefonen)');

-- ===== Direkte endring av score (som en PATCH mot REST) ignoreres =====
update public.social_profiles set score = 100, tier_index = 9 where user_id = auth.uid();
select test.ok((select score = 20 and tier_index = 2 from public.social_profiles where user_id = auth.uid()), 'score = 100 direkte ignoreres');

-- ===== Høyst 10 poeng opp per døgn =====
reset role;
set session_replication_role = replica;
update public.social_profiles set baseline_at = now() - interval '25 hours' where user_id = :'P';
set session_replication_role = origin;
set role authenticated;
update public.social_profiles set lift_scores = '{"ex-benkpress": 95}' where user_id = auth.uid();
select test.ok((select (lift_scores ->> 'ex-benkpress')::numeric = 70 from public.social_profiles where user_id = auth.uid()), 'nytt døgn: fra 60 høyst til 70');
update public.social_profiles set lift_scores = '{"ex-benkpress": 95}' where user_id = auth.uid();
select test.ok((select (lift_scores ->> 'ex-benkpress')::numeric = 70 from public.social_profiles where user_id = auth.uid()), 'samme døgn: fortsatt høyst 70');
update public.social_profiles set lift_scores = '{"ex-benkpress": 40}' where user_id = auth.uid();
select test.ok((select (lift_scores ->> 'ex-benkpress')::numeric = 40 and score = 13.3 from public.social_profiles where user_id = auth.uid()), 'ned går alltid (40, nivå 13,3)');

-- ===== Troverdighet: poengene kan ikke være høyere enn det tyngste delte settet gir =====
select pg_temp.as_user(:'Q');
insert into public.social_profiles (user_id, handle, display_name, visibility, is_16_plus) values (:'Q', 'kari_q', 'Kari', 2, true);
-- Benk 20 × 5 = 23,3 kg 1RM. For en person på 45 kg: ratio 0,519 → høyst 31,2 poeng.
select pg_temp.workout(:'Q', 'q1', 'ex-benkpress', 'weight', '[{"weight": 20, "reps": 5, "set_type": "normal"}]');
update public.social_profiles set lift_scores = '{"ex-benkpress": 90}' where user_id = auth.uid();
select test.ok((select (lift_scores ->> 'ex-benkpress')::numeric = 31.2 from public.social_profiles where user_id = auth.uid()), 'benk 20 × 5 gir ikke 90 poeng (høyst 31,2)');
-- Over 10 reps og urealistiske vekter teller ikke
select pg_temp.workout(:'Q', 'q2', 'ex-kneboy', 'weight', '[{"weight": 140, "reps": 30, "set_type": "normal"}, {"weight": 900, "reps": 1, "set_type": "normal"}]');
update public.social_profiles set lift_scores = '{"ex-benkpress": 20, "ex-kneboy": 80}' where user_id = auth.uid();
select test.ok((select not (lift_scores ? 'ex-kneboy') from public.social_profiles where user_id = auth.uid()), 'knebøy med 30 reps eller 900 kg gir ingen poeng');
-- Maskinløft høyst 59,9
select pg_temp.workout(:'Q', 'q3', 'ex-beinpress', 'weight', '[{"weight": 400, "reps": 5, "set_type": "normal"}]');
update public.social_profiles set lift_scores = '{"ex-benkpress": 20, "ex-beinpress": 90}' where user_id = auth.uid();
select test.ok((select (lift_scores ->> 'ex-beinpress')::numeric = 59.9 from public.social_profiles where user_id = auth.uid()), 'maskinløft høyst 59,9');
-- Pull-ups (kroppsvekt + ekstravekt): også med bare kroppsvekt (0 kg ekstra)
select pg_temp.workout(:'Q', 'q4', 'ex-pull-ups', 'bodyweight', '[{"weight": 0, "reps": 8, "set_type": "normal"}]');
update public.social_profiles set lift_scores = '{"ex-benkpress": 20, "ex-pull-ups": 40}' where user_id = auth.uid();
select test.ok((select (lift_scores ->> 'ex-pull-ups')::numeric = 40 from public.social_profiles where user_id = auth.uid()), 'pull-ups uten ekstravekt teller');
-- Kroppsvektløft måles i reps (025_bodyweight_reps.sql): mange reps teller nå, også for chin-ups og dips
reset role;
select test.ok(round(public.bodyweight_reps(0, 12, 80, 1), 3) = 12 and round(public.bodyweight_reps(20, 6, 80, 1), 3) = 14.75
  and round(public.bodyweight_reps(0, 10, 80, 1.05), 2) = 8.14, 'bodyweight_reps gir det samme som bodyweightReps i appen');
set role authenticated;
select pg_temp.workout(:'Q', 'q6', 'ex-pull-ups', 'bodyweight', '[{"weight": 0, "reps": 30, "set_type": "normal"}]');
select pg_temp.workout(:'Q', 'q7', 'ex-dips', 'bodyweight', '[{"weight": 0, "reps": 10, "set_type": "normal"}]');
select pg_temp.workout(:'Q', 'q8', 'ex-chin-ups', 'bodyweight', '[{"weight": 0, "reps": 3, "set_type": "normal"}]');
update public.social_profiles set lift_scores = '{"ex-benkpress": 20, "ex-pull-ups": 90, "ex-dips": 90, "ex-chin-ups": 90}' where user_id = auth.uid();
select test.ok((select (lift_scores ->> 'ex-pull-ups')::numeric = 90 from public.social_profiles where user_id = auth.uid()),
  '30 pull-ups med kroppsvekt teller (over 10 reps er lov for kroppsvektløft)');
select test.ok((select (lift_scores ->> 'ex-dips')::numeric = 50 from public.social_profiles where user_id = auth.uid()),
  'dips teller, men 10 dips gir høyst 50 poeng');
select test.ok((select (lift_scores ->> 'ex-chin-ups')::numeric < 50 and (lift_scores ->> 'ex-chin-ups')::numeric > 30 from public.social_profiles where user_id = auth.uid()),
  'chin-ups teller, regnet om til litt færre pull-ups');
-- Bevis eldre enn 30 dager teller ikke
select pg_temp.workout(:'Q', 'q5', 'ex-markloft', 'weight', '[{"weight": 200, "reps": 3, "set_type": "normal"}]', 40);
update public.social_profiles set lift_scores = '{"ex-benkpress": 20, "ex-markloft": 70}' where user_id = auth.uid();
select test.ok((select not (lift_scores ? 'ex-markloft') from public.social_profiles where user_id = auth.uid()), 'løft sist delt for 40 dager siden teller ikke');
-- Andre endringer (navn, synlighet) rører ikke styrketallene
update public.social_profiles set display_name = 'Kari Q' where user_id = auth.uid();
select test.ok((select display_name = 'Kari Q' and (lift_scores ->> 'ex-benkpress')::numeric = 20 from public.social_profiles where user_id = auth.uid()), 'navnebytte beholder styrketallene');
-- Kan ikke skrive serverens egne felter
update public.social_profiles set lift_baseline = '{"ex-benkpress": 100}', baseline_at = now() - interval '1 year' where user_id = auth.uid();
select test.ok((select lift_baseline is distinct from '{"ex-benkpress": 100}'::jsonb from public.social_profiles where user_id = auth.uid()), 'kan ikke sette eget utgangspunkt for døgnet');
-- Størrelsesgrense
-- Størrelse: en enorm lift_scores ryddes ned til gyldige løft (og databasen har i tillegg en grense, lift_scores_size)
update public.social_profiles set lift_scores = (select jsonb_object_agg('ex-x' || g, g) from generate_series(1, 400) g) || '{"ex-benkpress": 20}' where user_id = auth.uid();
select test.ok((select lift_scores = '{"ex-benkpress": 20}'::jsonb from public.social_profiles where user_id = auth.uid()), 'enorm lift_scores ryddes ned til gyldige løft');

-- ===== Poenghistorikk og «Fremgang» =====
reset role;
select test.ok((select count(*) from public.score_history where user_id = :'P') >= 3, 'serveren fører poenghistorikk');
set role authenticated;
select test.fails('select * from public.score_history', 'historikken kan ikke leses av brukere', 'permission denied');
select test.fails($q$select public.max_lift_score(auth.uid(), 'ex-benkpress')$q$, 'interne funksjoner kan ikke kalles av appen', 'permission denied');
select test.fails($q$select public.bodyweight_reps(0, 10, 80, 1)$q$, 'bodyweight_reps kan ikke kalles av appen', 'permission denied');

-- ===== Utfordringer: urealistiske sets teller ikke =====
select test.ok(public.heaviest('{"exercises": [{"exercise_id": "ex-x", "kind": "weight", "sets": [{"weight": 900, "reps": 1}, {"weight": 100, "reps": 3}]}]}', 'ex-x') = 100,
  'heaviest: 900 kg teller ikke');

rollback;
