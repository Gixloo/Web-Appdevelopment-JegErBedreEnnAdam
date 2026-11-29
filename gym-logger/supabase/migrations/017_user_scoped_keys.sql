-- RepGrade 1.4: hver bruker har sine egne id-er. Fase 1 av 2.
--
-- Før: id var primærnøkkel i hele tabellen, så to brukere kunne kollidere (f.eks. to som importerte samme
-- øvelse fra Hevy). Synken løste det ved å gi raden ny id (rekey/ownId i src/db/sync.ts).
-- Nå: primærnøkkelen er (user_id, id), og appen sender med «on conflict (user_id, id)».
-- Fase 1 (denne fila): id er FORTSATT unik i hele tabellen (indeksen «<tabell>_id_key»), så eldre app-versjoner
-- som sender «on conflict (id)» virker som før. Kollisjoner repareres fortsatt av synken.
-- Fase 2 (supabase/pending/018_drop_global_id_keys.sql): fjerner den globale id-indeksen når alle har oppdatert.
-- Trygt å kjøre flere ganger.

do $$
declare t text; pk text; cols text;
begin
  foreach t in array array['exercises', 'routines', 'routine_exercises', 'workouts', 'workout_exercises', 'sets', 'profiles', 'bodyweights'] loop
    select c.conname, string_agg(a.attname, ',' order by array_position(c.conkey, a.attnum))
      into pk, cols
    from pg_constraint c
    join pg_attribute a on a.attrelid = c.conrelid and a.attnum = any (c.conkey)
    where c.conrelid = format('public.%I', t)::regclass and c.contype = 'p'
    group by c.conname;
    if cols is distinct from 'user_id,id' then
      -- Eldre apper bruker «on conflict (id)»: behold id unik til fase 2.
      execute format('create unique index if not exists %I on public.%I (id)', t || '_id_key', t);
      execute format('alter table public.%I drop constraint %I', t, pk);
      execute format('alter table public.%I add primary key (user_id, id)', t);
    end if;
  end loop;
end $$;
