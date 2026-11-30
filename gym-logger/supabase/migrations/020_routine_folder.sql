-- RepGrade 2.0: mapper for rutiner. Mappen er bare et navn på rutinen (null = ingen mappe).
-- Routine folders: a plain folder name on each routine (null = no folder). Safe to run more than once.
alter table public.routines add column if not exists folder text;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'routines_folder_length') then
    alter table public.routines add constraint routines_folder_length check (folder is null or char_length(folder) between 1 and 40);
  end if;
end $$;
