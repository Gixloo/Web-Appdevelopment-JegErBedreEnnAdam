-- RepGrade 1.4: rapporter havner hos eieren, og krasj i appen registreres (uten personopplysninger).
--
-- Rapporter: hver ny rad i public.reports kaller Edge-funksjonen «report-alert» (via pg_net), som sender
-- en e-post til eieren med Resend. Krever hemmelighetene «report_alert_url» og «report_alert_secret» i Vault
-- (se README, «Moderering»). Uten dem, eller om kallet feiler, lagres rapporten likevel.
-- Feil: appen sender krasj og synkfeil til public.client_errors via log_client_error(): appversjon, feilmelding,
-- hvor i appen og type enhet. Aldri bruker-id, e-post, navn eller treningsdata (appen vasker meldingen først).
-- Begrenset: høyst 300 nye per time, samme melding telles opp i stedet for å lagres på nytt, og alt slettes etter 90 dager.
-- Trygt å kjøre flere ganger.

-- ---------- Rapporter: status for behandling ----------
alter table public.reports add column if not exists status text not null default 'open';
alter table public.reports add column if not exists resolved_at timestamptz;
alter table public.reports add column if not exists note text;
alter table public.reports drop constraint if exists reports_status_check;
alter table public.reports add constraint reports_status_check check (status in ('open', 'resolved', 'dismissed'));

create or replace function public.report_alert()
returns trigger language plpgsql security definer set search_path = '' as $$
declare url text; secret text;
begin
  -- Bare der pg_net og Vault finnes (Supabase). Lokalt og i tester gjør den ingenting.
  if not exists (select 1 from pg_extension where extname = 'pg_net') or to_regclass('vault.decrypted_secrets') is null then
    return null;
  end if;
  execute 'select decrypted_secret from vault.decrypted_secrets where name = $1' into url using 'report_alert_url';
  execute 'select decrypted_secret from vault.decrypted_secrets where name = $1' into secret using 'report_alert_secret';
  if url is null or secret is null then return null; end if;
  execute 'select net.http_post(url := $1, body := $2, headers := $3)'
    using url, jsonb_build_object('report_id', new.id), jsonb_build_object('Content-Type', 'application/json', 'x-report-secret', secret);
  return null;
exception when others then
  -- Rapporten skal lagres selv om varselet ikke kan sendes.
  raise warning 'report_alert: %', sqlerrm;
  return null;
end $$;
revoke all on function public.report_alert() from public, anon, authenticated;
drop trigger if exists reports_alert on public.reports;
create trigger reports_alert after insert on public.reports for each row execute function public.report_alert();

-- ---------- Feil fra appen ----------
create table if not exists public.client_errors (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  occurrences integer not null default 1,
  app_version text check (char_length(app_version) <= 32),
  source text not null default 'error' check (source in ('render', 'error', 'promise', 'sync')),
  message text not null check (char_length(message) between 1 and 500),
  stack text check (char_length(stack) <= 4096),
  route text check (char_length(route) <= 200),
  platform text check (char_length(platform) <= 80)
);
create index if not exists client_errors_recent_idx on public.client_errors (last_seen_at desc);
alter table public.client_errors enable row level security;
revoke all on public.client_errors from public, anon, authenticated;

/* Registrer en feil fra appen. Kan kalles uten innlogging (krasj før innlogging teller også), men kan ikke lese noe. */
create or replace function public.log_client_error(app_version text, message text, stack text default null, route text default null,
                                                   platform text default null, source text default 'error')
returns void language plpgsql security definer set search_path = '' as $$
declare m text := left(btrim(coalesce(message, '')), 500); v text := left(app_version, 32); src text := coalesce(source, 'error');
begin
  if m = '' or src not in ('render', 'error', 'promise', 'sync') then return; end if;
  -- Samme feil (melding + versjon) siste døgnet: tell opp i stedet for en ny rad.
  update public.client_errors c set occurrences = c.occurrences + 1, last_seen_at = now()
  where c.message = m and c.app_version is not distinct from v and c.last_seen_at > now() - interval '1 day';
  if found then return; end if;
  -- Grense mot oversvømmelse: høyst 300 nye feil per time totalt.
  if (select count(*) from public.client_errors where created_at > now() - interval '1 hour') >= 300 then return; end if;
  insert into public.client_errors (app_version, source, message, stack, route, platform)
  values (v, src, m, left(stack, 4096), left(route, 200), left(platform, 80));
  -- Rydd av og til: feil eldre enn 90 dager slettes.
  if random() < 0.02 then
    delete from public.client_errors where last_seen_at < now() - interval '90 days';
  end if;
end $$;
revoke all on function public.log_client_error(text, text, text, text, text, text) from public;
grant execute on function public.log_client_error(text, text, text, text, text, text) to anon, authenticated;
