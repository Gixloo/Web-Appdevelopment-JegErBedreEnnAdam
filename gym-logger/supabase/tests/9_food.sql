-- Kaloridagbok (021_food_entries.sql). Kjøres av scripts/test-db.sh. Alt rulles tilbake.
\set A '90000000-0000-0000-0000-000000000001'
\set B '90000000-0000-0000-0000-000000000002'

begin;
insert into auth.users (id) values (:'A'), (:'B');
set role authenticated;
select set_config('request.jwt.claim.sub', :'A', false);
insert into public.food_entries (id, user_id, date, meal, name, kcal, protein, updated_at)
  values ('f-1', :'A', '2026-11-30', 'lunch', 'Havregrøt', 350, 12, now());
select test.ok((select kcal = 350 and server_updated_at is not null from public.food_entries where id = 'f-1'), 'egen matrad lagres');
insert into public.food_entries (id, user_id, date, name, kcal, updated_at) values ('f-1', :'A', '2026-11-30', 'Havregrøt', 360, now())
  on conflict (user_id, id) do update set kcal = excluded.kcal;
select test.ok((select kcal = 360 from public.food_entries where id = 'f-1'), 'appen kan oppdatere med on conflict (user_id, id)');
select set_config('request.jwt.claim.sub', :'B', false);
select test.ok((select count(*) = 0 from public.food_entries), 'andre ser ikke matloggen din');
select test.fails($q$insert into public.food_entries (id, user_id, date, name, kcal, updated_at)
  values ('f-2', '90000000-0000-0000-0000-000000000001', '2026-11-30', 'X', 1, now())$q$, 'kan ikke skrive i andres matlogg');
select test.fails($q$insert into public.food_entries (id, user_id, date, name, kcal, updated_at)
  values ('f-3', '90000000-0000-0000-0000-000000000002', '2026-11-30', 'X', -5, now())$q$, 'negative kalorier avvises');
select test.fails($q$insert into public.food_entries (id, user_id, date, meal, name, kcal, updated_at)
  values ('f-4', '90000000-0000-0000-0000-000000000002', '2026-11-30', 'brunch', 'X', 5, now())$q$, 'ukjent måltid avvises');
rollback;
