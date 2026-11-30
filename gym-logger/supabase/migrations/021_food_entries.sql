-- RepGrade 2.0: kaloridagbok. Hver rad er én matvare spist på en dag (lokal dato, «YYYY-MM-DD»).
-- Kosthold regnes som helseopplysninger: appen sender radene bare når brukeren har gitt samtykke
-- (samme samtykke som kroppsvekt), og sletter dem her når samtykket trekkes.
-- Food log: one row per food eaten on a local date. Synced only with health consent. Safe to run more than once.

create table if not exists public.food_entries (
  id text not null check (char_length(id) between 1 and 64),
  user_id uuid not null references auth.users on delete cascade,
  date date not null,
  meal text not null default 'snack' check (meal in ('breakfast', 'lunch', 'dinner', 'snack')),
  name text not null check (char_length(name) between 1 and 80),
  kcal numeric not null check (kcal >= 0 and kcal <= 20000),
  protein numeric check (protein is null or (protein >= 0 and protein <= 2000)),
  carbs numeric check (carbs is null or (carbs >= 0 and carbs <= 2000)),
  fat numeric check (fat is null or (fat >= 0 and fat <= 2000)),
  updated_at timestamptz not null,
  deleted smallint not null default 0,
  server_updated_at timestamptz not null default clock_timestamp(),
  primary key (user_id, id)
);

drop trigger if exists touch_food_entries on public.food_entries;
create trigger touch_food_entries before insert or update on public.food_entries
  for each row execute function public.touch_server_updated_at();
drop trigger if exists clamp_updated_at_food_entries on public.food_entries;
create trigger clamp_updated_at_food_entries before insert or update on public.food_entries
  for each row execute function public.clamp_updated_at();

alter table public.food_entries enable row level security;
drop policy if exists "own rows" on public.food_entries;
create policy "own rows" on public.food_entries for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create index if not exists food_entries_pull_idx on public.food_entries (user_id, server_updated_at, id);

grant select, insert, update, delete on public.food_entries to authenticated;
revoke all on public.food_entries from anon;
