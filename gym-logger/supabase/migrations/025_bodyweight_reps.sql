-- RepGrade 2.3: pull-ups, chin-ups og dips måles i reps med kroppsvekt, ikke i beregnet 1RM.
--
-- Appen (src/lib/strength.ts) regner hvert set om til «reps med bare kroppsvekt»:
--   maks = (kroppsvekt + ekstravekt) / kroppsvekt × (1 + (reps − 1) / 30) / faktor,  reps med kroppsvekt = 1 + 30 × (maks − 1)
-- og sammenligner med standarder i reps (rep_anchors). Tunge vektede sett (minst 25 % ekstra, høyst 10 reps) regnes
-- også som 1RM mot de vanlige standardene (anchors); det beste teller. Chin-ups og dips teller nå også i nivået.
--
-- Serveren kjenner ikke kroppsvekten, så taket (max_lift_score) bruker som før en person på 45 kg og de rauseste
-- standardene (kvinner). Bare kroppsvekt gir de samme repsene uansett vekt. Trygt å kjøre flere ganger.

alter table public.ranked_lifts add column if not exists rep_anchors numeric[];
alter table public.ranked_lifts drop constraint if exists ranked_lifts_rep_anchors_size;
alter table public.ranked_lifts add constraint ranked_lifts_rep_anchors_size check (rep_anchors is null or array_length(rep_anchors, 1) = 6);

-- Speiler RANKED, STANDARDS[…].female og REP_STANDARDS[…].female i src/lib/strength.ts (sjekkes av src/lib/strengthSql.test.ts).
insert into public.ranked_lifts (exercise_id, category, factor, bw_load, machine, anchors, rep_anchors) values
  ('ex-pull-ups', 'pull', 1, true, false, '{0.9,1.0,1.15,1.4,1.65,1.95}', '{0.5,1,4,11,16,22}'),
  ('ex-chin-ups', 'pull', 1.05, true, false, '{0.9,1.0,1.15,1.4,1.65,1.95}', '{0.5,1,4,11,16,22}'),
  ('ex-dips', 'push', 1, true, false, '{0.9,1.05,1.2,1.5,1.8,2.1}', '{1,5,10,18,25,32}')
on conflict (exercise_id) do update set
  category = excluded.category, factor = excluded.factor, bw_load = excluded.bw_load, machine = excluded.machine,
  anchors = excluded.anchors, rep_anchors = excluded.rep_anchors;

-- Reps med bare kroppsvekt som et set tilsvarer (samme som bodyweightReps i appen).
create or replace function public.bodyweight_reps(w numeric, reps numeric, bw numeric, factor numeric)
returns numeric language sql immutable set search_path = '' as $$
  select case when reps is null or reps <= 0 or bw is null or bw <= 0 then 0
              else greatest(0, 1 + 30 * ((bw + greatest(coalesce(w, 0), 0)) / bw * (1 + (reps - 1) / 30) / factor - 1)) end;
$$;

/* Høyeste troverdige poeng for et løft: det beste delte settet for en person på 45 kg med de rauseste standardene.
   Stangløft: 1–10 reps, høyst 600 kg. Kroppsvektløft: reps med kroppsvekt (1–100 reps), eller som 1RM for tunge
   vektede sett. null når serveren ikke har sett løftet i en delt økt. */
create or replace function public.max_lift_score(u uuid, ex text)
returns numeric language plpgsql stable security definer set search_path = '' as $$
declare r public.ranked_lifts; best numeric; bw constant numeric := 45;
begin
  select * into r from public.ranked_lifts where exercise_id = ex;
  if not found then return null; end if;
  if r.rep_anchors is not null then
    select max(greatest(
             public.score_from_ratio(public.bodyweight_reps(x.weight, x.reps, bw, r.factor), r.rep_anchors),
             case when x.weight >= 0.25 * bw and x.reps <= 10
                  then public.score_from_ratio((bw + x.weight) * (case when x.reps = 1 then 1 else 1 + x.reps / 30 end) / bw / r.factor, r.anchors)
                  else 0 end))
      into best
    from public.shared_sets(u, ex) x
    where x.reps between 1 and 100 and x.weight between 0 and 600;
    return best;
  end if;
  select max((case when r.bw_load then bw + x.weight else x.weight end)
             * (case when x.reps = 1 then 1 else 1 + x.reps / 30 end) / bw / r.factor)
    into best
  from public.shared_sets(u, ex) x
  where x.reps between 1 and 10 and x.weight between 0 and 600 and (r.bw_load or x.weight > 0);
  if best is null then return null; end if;
  return case when r.machine then least(59.9, public.score_from_ratio(best, r.anchors)) else public.score_from_ratio(best, r.anchors) end;
end $$;

revoke all on function public.bodyweight_reps(numeric, numeric, numeric, numeric) from public, anon, authenticated;
revoke all on function public.max_lift_score(uuid, text) from public, anon, authenticated;

-- Sjekk alle eksisterende profiler på nytt mot de nye takene.
do $$
begin
  perform set_config('repgrade.recheck_strength', 'on', true);
  update public.social_profiles set lift_scores = lift_scores;
  perform set_config('repgrade.recheck_strength', 'off', true);
end $$;
