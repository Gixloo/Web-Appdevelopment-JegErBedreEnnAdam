-- Mapper for rutiner (020_routine_folder.sql). Kjøres av scripts/test-db.sh. Alt rulles tilbake.
\set A '80000000-0000-0000-0000-000000000001'

begin;
insert into auth.users (id) values (:'A');
set role authenticated;
select set_config('request.jwt.claim.sub', :'A', false);
insert into public.routines (id, user_id, name, notes, folder, updated_at) values ('r-1', :'A', 'Push', '', 'PPL', now());
select test.ok((select folder = 'PPL' from public.routines where id = 'r-1'), 'rutinen lagres med mappe');
insert into public.routines (id, user_id, name, notes, updated_at) values ('r-2', :'A', 'Pull', '', now());
select test.ok((select folder is null from public.routines where id = 'r-2'), 'rutiner uten mappe (eldre app-versjoner) går fint');
do $$
begin
  begin
    update public.routines set folder = repeat('x', 41) where id = 'r-1';
    raise exception 'for langt mappenavn ble godtatt';
  exception when check_violation then
    raise notice 'ok  mappenavn over 40 tegn avvises';
  end;
end $$;
rollback;
