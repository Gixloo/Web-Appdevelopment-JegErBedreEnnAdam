-- RepGrade 1.4.1: løfteutfordringer («Først til målet» og «Størst fremgang») regnes fra den tyngste vekten
-- du faktisk løftet (kilo på stanga i et fullført set), ikke beregnet 1RM.
-- Tallet regnes fra settene i hver delte økt (activities.data.exercises), så gamle økter teller med en gang.
-- Oppvarmingssett og øvelser med kroppsvekt (der vekten bare er ekstravekten) teller ikke.
-- Trygt å kjøre flere ganger.

/* Tyngste vekt løftet i en økt for én øvelse (minst 1 rep, ikke oppvarming). null hvis øvelsen ikke er med. */
create or replace function public.heaviest(d jsonb, ex text)
returns numeric language sql immutable set search_path = '' as $$
  select max((s ->> 'weight')::numeric)
  from jsonb_array_elements(coalesce(d -> 'exercises', '[]'::jsonb)) e,
       jsonb_array_elements(coalesce(e -> 'sets', '[]'::jsonb)) s
  where e ->> 'exercise_id' = ex and coalesce(e ->> 'kind', 'weight') = 'weight'
    and coalesce((s ->> 'reps')::numeric, 0) >= 1 and coalesce(s ->> 'set_type', 'normal') <> 'warmup'
    and (s ->> 'weight')::numeric > 0;
$$;
revoke all on function public.heaviest(jsonb, text) from public, anon;
grant execute on function public.heaviest(jsonb, text) to authenticated;

create or replace function public.standings_of(challenge uuid)
returns table (rank bigint, user_id uuid, value numeric, reached_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
declare c public.challenges;
begin
  select * into c from public.challenges where id = challenge;
  return query
  with m as (
    select cm.user_id from public.challenge_members cm where cm.challenge_id = challenge and cm.status = 'joined'
  ), inside as (
    select a.* from public.activities a join m on m.user_id = a.user_id
    where a.started_at >= c.starts_at and a.started_at < c.ends_at
  ), v as (
    select m.user_id,
      case c.kind
        when 'workouts' then (select count(*)::numeric from inside i where i.user_id = m.user_id)
        when 'volume' then (select coalesce(sum((i.data ->> 'volume_kg')::numeric), 0) from inside i where i.user_id = m.user_id)
        when 'weekly' then (select count(*)::numeric from (
            select date_trunc('week', i.started_at) w from inside i where i.user_id = m.user_id
            group by 1 having count(*) >= c.target) weeks)
        when 'lift' then greatest(0,
            coalesce((select max(public.heaviest(i.data, c.exercise_id)) from inside i where i.user_id = m.user_id), 0)
          - coalesce((select max(public.heaviest(a.data, c.exercise_id)) from public.activities a
                      where a.user_id = m.user_id and a.started_at < c.starts_at),
                     (select max(public.heaviest(i.data, c.exercise_id)) from inside i where i.user_id = m.user_id
                      and i.started_at = (select min(j.started_at) from inside j where j.user_id = m.user_id
                                          and public.heaviest(j.data, c.exercise_id) is not null)), 0))
        when 'goal' then coalesce((select max(public.heaviest(i.data, c.exercise_id)) from inside i where i.user_id = m.user_id), 0)
      end as val,
      -- Første økt der målet ble nådd (bare «goal»).
      case when c.kind = 'goal' then (select min(i.started_at) from inside i where i.user_id = m.user_id
                                      and public.heaviest(i.data, c.exercise_id) >= c.target) end as reached
    from m
  )
  select rank() over (order by v.reached asc nulls last, v.val desc), v.user_id, round(v.val, 1), v.reached
  from v order by v.reached asc nulls last, v.val desc;
end $$;

revoke all on function public.standings_of(uuid) from public, anon, authenticated;
