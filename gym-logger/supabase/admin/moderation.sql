-- Moderering i RepGrade. Kjør bitene du trenger i Supabase → SQL Editor (som eier; RLS gjelder ikke der).
-- Prosessen er beskrevet i README («Moderering»).

-- 1) Åpne rapporter, nyeste først, med navn og brukernavn
select r.id, r.created_at, r.reason, r.activity_id,
       t.handle as target, t.display_name as target_name, t.visibility as target_visibility,
       f.handle as reporter
from public.reports r
left join public.social_profiles t on t.user_id = r.target
left join public.social_profiles f on f.user_id = r.reporter
where r.status = 'open'
order by r.created_at desc;

-- 2) Se økta som ble rapportert (bytt ut verdiene)
-- select name, started_at, data from public.activities where user_id = '<target uuid>' and id = '<activity_id>';

-- 3) Fjern én økt fra feeden (bytt ut verdiene). Økta ligger fortsatt i brukerens egen app.
-- delete from public.activities where user_id = '<target uuid>' and id = '<activity_id>';

-- 4) Fjern hele den sosiale profilen og alle delte økter til en bruker (treningsdataene beholdes).
--    Brukeren kan lage en ny sosial profil; gjentatt misbruk: slett kontoen under Authentication → Users.
-- delete from public.activities where user_id = '<target uuid>';
-- delete from public.social_profiles where user_id = '<target uuid>';

-- 5) Merk rapporten som behandlet (resolved) eller avvist (dismissed), med en kort notat
-- update public.reports set status = 'resolved', resolved_at = now(), note = 'Økt fjernet' where id = '<report id>';

-- Feil fra appen: de vanligste siste 7 dagene
select message, app_version, source, route, platform, occurrences, last_seen_at
from public.client_errors
where last_seen_at > now() - interval '7 days'
order by occurrences desc, last_seen_at desc
limit 50;
