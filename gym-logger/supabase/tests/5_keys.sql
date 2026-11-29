-- Nøkler per bruker (017 fase 1, og fase 2 fra supabase/pending/). Kjøres av scripts/test-db.sh. Alt rulles tilbake.
\set A '50000000-0000-0000-0000-000000000001'
\set B '50000000-0000-0000-0000-000000000002'

begin;
insert into auth.users (id) select unnest(array[:'A', :'B']::uuid[]);
select test.ok((select string_agg(a.attname, ',' order by array_position(c.conkey, a.attnum))
                from pg_constraint c join pg_attribute a on a.attrelid = c.conrelid and a.attnum = any (c.conkey)
                where c.conrelid = 'public.workouts'::regclass and c.contype = 'p') = 'user_id,id', 'primærnøkkelen er (user_id, id)');

set role authenticated;
create or replace function pg_temp.as_user(u uuid) returns void language sql as $$ select set_config('request.jwt.claim.sub', u::text, false) $$;
create or replace function pg_temp.w(u uuid, name text) returns void language sql as $$
  insert into public.workouts (id, user_id, name, started_at, updated_at) values ('w-samme', u, name, now(), now())
  on conflict (user_id, id) do update set name = excluded.name, updated_at = excluded.updated_at
$$;

-- ===== Fase 1: ny app (on conflict (user_id, id)) og eldre app (on conflict (id)) virker begge =====
select pg_temp.as_user(:'A');
select pg_temp.w(:'A', 'A sin');
select pg_temp.w(:'A', 'A sin, endret');
select test.ok((select name = 'A sin, endret' from public.workouts where id = 'w-samme'), 'ny app: oppdaterer egen rad med on conflict (user_id, id)');
insert into public.workouts (id, user_id, name, started_at, updated_at) values ('w-samme', :'A', 'eldre app', now(), now())
  on conflict (id) do update set name = excluded.name;
select test.ok((select name = 'eldre app' from public.workouts where id = 'w-samme'), 'eldre app: on conflict (id) virker fortsatt i fase 1');
select pg_temp.as_user(:'B');
select test.fails(format($q$select pg_temp.w(%L, 'B sin')$q$, :'B'), 'fase 1: samme id for to brukere avvises fortsatt (synken reparerer)', 'workouts_id_key');

-- ===== Fase 2 =====
reset role;
\ir ../pending/018_drop_global_id_keys.sql
set role authenticated;
select pg_temp.as_user(:'B');
select pg_temp.w(:'B', 'B sin');
select test.ok((select count(*) = 1 and min(name) = 'B sin' from public.workouts where id = 'w-samme'), 'fase 2: B har sin egen rad med samme id, og ser ikke A sin');
select pg_temp.as_user(:'A');
select test.ok((select name = 'eldre app' from public.workouts where id = 'w-samme'), 'A sin rad er urørt');
reset role;
select test.ok((select count(*) = 2 from public.workouts where id = 'w-samme'), 'to rader med samme id i databasen');
select test.fails($q$insert into public.workouts (id, user_id, name, started_at, updated_at) values ('w-samme', '50000000-0000-0000-0000-000000000001', 'x', now(), now()) on conflict (id) do nothing$q$,
  'fase 2: eldre app (on conflict (id)) får feil til den oppdaterer', 'no unique or exclusion constraint');

rollback;
