-- Rapporter og feil fra appen (016_reports_errors.sql). Kjøres av scripts/test-db.sh. Alt rulles tilbake.
\set R '40000000-0000-0000-0000-000000000001'
\set T '40000000-0000-0000-0000-000000000002'

begin;
insert into auth.users (id) select unnest(array[:'R', :'T']::uuid[]);
insert into public.profiles (id, user_id, updated_at, social) select u::text, u, now(), 1 from unnest(array[:'R', :'T']::uuid[]) u;
insert into public.social_profiles (user_id, handle, display_name) values (:'R', 'rita_r', 'Rita'), (:'T', 'tom_t', 'Tom');

set role authenticated;
create or replace function pg_temp.as_user(u uuid) returns void language sql as $$ select set_config('request.jwt.claim.sub', u::text, false) $$;

-- ===== Rapporter =====
select pg_temp.as_user(:'R');
insert into public.reports (reporter, target, reason) values (:'R', :'T', 'Spam');
reset role;
select test.ok((select status = 'open' and resolved_at is null from public.reports where reporter = :'R'), 'ny rapport er åpen');
select test.ok(true, 'varselet (report_alert) stopper ikke rapporten når pg_net/Vault mangler');
select test.fails($q$update public.reports set status = 'ukjent'$q$, 'ugyldig status avvises', 'reports_status_check');
update public.reports set status = 'resolved', resolved_at = now(), note = 'Sjekket' where reporter = :'R';
select test.ok((select status = 'resolved' from public.reports where reporter = :'R'), 'eier kan behandle rapporter');
set role authenticated;
select pg_temp.as_user(:'R');
select test.fails('select * from public.reports', 'brukere kan fortsatt ikke lese rapporter', 'permission denied');
select test.fails($q$select public.report_alert()$q$, 'varselfunksjonen kan ikke kalles av appen', 'permission denied');

-- ===== Feil fra appen =====
select public.log_client_error('1.4.0', 'TypeError: x is undefined', 'at Foo (app.js:1:2)', '/workout', 'iOS Safari (app)', 'render');
select public.log_client_error('1.4.0', 'TypeError: x is undefined', null, '/workout', 'iOS Safari (app)', 'render');
select public.log_client_error('1.4.0', '   ', null, null, null, 'error');
select public.log_client_error('1.4.0', 'Noe annet', null, null, null, 'ukjent-kilde');
select test.fails('select * from public.client_errors', 'feilene kan ikke leses av appen', 'permission denied');
select test.fails($q$insert into public.client_errors (message) values ('x')$q$, 'kan ikke skrive rett i tabellen', 'permission denied');
reset role;
select test.ok((select count(*) = 1 and max(occurrences) = 2 from public.client_errors), 'samme feil telles opp, tom melding og ukjent kilde lagres ikke');
select test.ok((select stack is not null and route = '/workout' from public.client_errors), 'stack og rute lagres');
-- Lange felt kuttes
set role anon;
select set_config('request.jwt.claim.sub', '', false);
select public.log_client_error(repeat('9', 50), repeat('a', 900), repeat('s', 9000), repeat('r', 400), repeat('p', 200), 'error');
reset role;
select test.ok((select char_length(message) = 500 and char_length(stack) = 4096 and char_length(route) = 200 and char_length(app_version) = 32
  from public.client_errors where message like 'aaa%'), 'uinnlogget kan sende en feil, og lange felt kuttes');
-- Grense: høyst 300 nye per time
insert into public.client_errors (message, created_at) select 'fyll ' || g, now() from generate_series(1, 300) g;
set role anon;
select public.log_client_error('1.4.0', 'Over grensen', null, null, null, 'error');
reset role;
select test.ok(not exists (select 1 from public.client_errors where message = 'Over grensen'), 'høyst 300 nye feil per time');

rollback;
