-- RepGrade: hver bruker har sine egne id-er. Fase 2 av 2 (fase 1: migrations/017_user_scoped_keys.sql).
--
-- KJØR FØRST NÅR alle aktive brukere har en app-versjon med 017 (synken sender «on conflict (user_id, id)»).
-- Eldre versjoner sender «on conflict (id)» og får synkfeil etter dette («there is no unique or exclusion
-- constraint matching the ON CONFLICT specification»), til de oppdaterer.
-- Etterpå kan to brukere ha samme id. Flytt fila til supabase/migrations/ (med neste ledige nummer) når den er kjørt, og kjør
-- node scripts/make-setup-sql.mjs. rekey/ownId i synken kan fjernes i en senere versjon.
-- Trygt å kjøre flere ganger.

do $$
declare t text;
begin
  foreach t in array array['exercises', 'routines', 'routine_exercises', 'workouts', 'workout_exercises', 'sets', 'profiles', 'bodyweights'] loop
    execute format('drop index if exists public.%I', t || '_id_key');
  end loop;
end $$;
