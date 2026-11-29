-- RepGrade 1.4: en telefon med feil klokke kan ikke vinne for alltid.
--
-- Synken lar siste endring vinne etter updated_at, som telefonen setter med sin egen klokke. Står klokka langt
-- fram (f.eks. et år), ville endringene derfra slått alle nyere endringer fra andre enheter. Serveren kapper derfor
-- updated_at til sin egen tid + 5 minutter. Appen gjør det samme når den sender (clampFuture i src/db/merge.ts),
-- og når telefonen med feil klokke henter raden igjen, får den den kappede tiden.
-- Klokker som går bak kan ikke rettes på samme måte; de taper bare mot nyere endringer, som før.
-- Trygt å kjøre flere ganger.

create or replace function public.clamp_updated_at()
returns trigger language plpgsql as $$
begin
  if new.updated_at > now() + interval '5 minutes' then
    new.updated_at := now() + interval '5 minutes';
  end if;
  return new;
end $$;

do $$
declare t text;
begin
  foreach t in array array['exercises', 'routines', 'routine_exercises', 'workouts', 'workout_exercises', 'sets', 'profiles', 'bodyweights'] loop
    execute format('drop trigger if exists clamp_updated_at_%1$s on public.%1$I', t);
    execute format('create trigger clamp_updated_at_%1$s before insert or update on public.%1$I
                    for each row execute function public.clamp_updated_at()', t);
  end loop;
end $$;
