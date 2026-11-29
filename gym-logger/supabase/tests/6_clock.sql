-- Feil klokke på telefonen (018_clamp_updated_at.sql). Kjøres av scripts/test-db.sh. Alt rulles tilbake.
\set A '60000000-0000-0000-0000-000000000001'

begin;
insert into auth.users (id) values (:'A');
set role authenticated;
select set_config('request.jwt.claim.sub', :'A', false);
insert into public.workouts (id, user_id, name, started_at, updated_at) values ('w-fram', :'A', 'Fra framtida', now(), now() + interval '1 year');
select test.ok((select updated_at <= now() + interval '5 minutes' from public.workouts where id = 'w-fram'), 'updated_at et år fram kappes til serverens tid + 5 min');
insert into public.workouts (id, user_id, name, started_at, updated_at) values ('w-nå', :'A', 'Nå', now(), now() + interval '2 minutes');
select test.ok((select updated_at = now() + interval '2 minutes' from public.workouts where id = 'w-nå'), 'litt fram (2 min) beholdes');
update public.workouts set updated_at = now() + interval '10 years' where id = 'w-nå';
select test.ok((select updated_at <= now() + interval '5 minutes' from public.workouts where id = 'w-nå'), 'gjelder også oppdateringer');
insert into public.bodyweights (id, user_id, date, weight_kg, updated_at) values ('bw-1', :'A', now(), 80, now() + interval '1 day');
select test.ok((select updated_at <= now() + interval '5 minutes' from public.bodyweights where id = 'bw-1'), 'gjelder alle synkede tabeller (også kroppsvekt)');
rollback;
