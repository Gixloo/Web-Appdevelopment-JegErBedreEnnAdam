import { describe, expect, it } from 'vitest';
import { BUILTIN_EXERCISES } from '../db/exercises';
import { programById } from '../db/programs';
import {
  alternativesFor,
  coachPlan,
  coachProgram,
  coachProgramPlan,
  nextDayIndex,
  orderedDays,
  progress,
  rotatedExercise,
  weeksSince,
  type CoachSet,
  type CoachWorkout,
} from './coach';

const lib = BUILTIN_EXERCISES.map((e) => ({ ...e, updated_at: '', deleted: 0 as const, dirty: 0 as const }));
const w = (id: string, name: string, day: number): CoachWorkout => ({
  id,
  name,
  started_at: `2026-03-${String(day).padStart(2, '0')}T10:00:00.000Z`,
  ended_at: `2026-03-${String(day).padStart(2, '0')}T11:00:00.000Z`,
});
const sets = (workout_id: string, exercise_id: string, list: [number, number][]): CoachSet[] =>
  list.map(([weight, reps]) => ({ workout_id, exercise_id, weight, reps, set_type: 'normal', completed_at: '2026-03-01T10:10:00.000Z' }));
const scheme = { reps: 8, top: 10 };

describe('RepGrade Coach', () => {
  it('velger program etter mål, dager og erfaring', () => {
    expect(coachProgram({ goal: 'strength', weekly_target: 3, experience: 'intermediate' }).id).toBe('sl5x5');
    expect(coachProgram({ goal: 'hypertrophy', weekly_target: 4, experience: 'intermediate' }).id).toBe('ul4');
  });

  it('neste dag følger etter siste programøkt', () => {
    const p = programById('ul4')!;
    expect(nextDayIndex(p, [])).toBe(0);
    expect(nextDayIndex(p, [w('a', p.routines[0].name, 1), w('b', p.routines[1].name, 3), w('x', 'Egen økt', 4)])).toBe(2);
    expect(nextDayIndex(p, [w('a', p.routines[p.routines.length - 1].name, 1)])).toBe(0);
  });

  it('følger brukerens rekkefølge på dagene, og et valgt neste dag til den er gjort', () => {
    const p = programById('ul4')!;
    const [a, b, c, d] = p.routines.map((r) => r.name);
    const order = [c, a, d, b];
    expect(orderedDays(p, order).map((r) => r.name)).toEqual(order);
    // Ukjente navn hoppes over, manglende dager legges bakerst
    expect(orderedDays(p, ['Finnes ikke', d]).map((r) => r.name)).toEqual([d, a, b, c]);
    // Etter c kommer a i brukerens rekkefølge
    expect(nextDayIndex(p, [w('1', c, 1)], order)).toBe(1);
    // Valgt neste dag gjelder til en økt med det navnet er ferdig etter valget
    const choice = { day: b, at: '2026-03-02T00:00:00.000Z' };
    expect(nextDayIndex(p, [w('1', c, 1)], order, choice)).toBe(3);
    expect(nextDayIndex(p, [w('1', c, 1), w('2', b, 3)], order, choice)).toBe(0); // b er gjort: etter b kommer c
  });

  it('viser planen for alle dagene, med neste markert', () => {
    const profile = { goal: 'hypertrophy' as const, weekly_target: 4, experience: 'intermediate' as const };
    const all = coachProgramPlan({
      profile,
      since: '2026-03-01T00:00:00.000Z',
      today: new Date('2026-03-05'),
      workouts: [],
      sets: [],
      library: lib,
    });
    expect(all.days).toHaveLength(4);
    expect(all.nextIndex).toBe(0);
    expect(all.days.every((d) => d.exercises.length > 0)).toBe(true);
    expect(
      coachPlan({ profile, since: '2026-03-01T00:00:00.000Z', today: new Date('2026-03-05'), workouts: [], sets: [], library: lib })
        .dayName,
    ).toBe(all.days[0].dayName);
  });

  it('ny øvelse: ingen vekt, du velger selv', () => {
    expect(progress('ex-benkpress', 'Stang', 'weight', scheme, [], [])).toEqual({ weight: null, reps: 8, change: { kind: 'new' } });
  });

  it('klarte toppen på alle sett: ett steg tyngre', () => {
    const r = progress(
      'ex-benkpress',
      'Stang',
      'weight',
      scheme,
      sets('a', 'ex-benkpress', [
        [80, 10],
        [80, 10],
        [80, 11],
      ]),
      [w('a', 'x', 1)],
    );
    expect(r).toEqual({ weight: 82.5, reps: 8, change: { kind: 'heavier', from: 80 } });
  });

  it('under toppen: samme vekt, ett rep til', () => {
    const r = progress(
      'ex-benkpress',
      'Stang',
      'weight',
      scheme,
      sets('a', 'ex-benkpress', [
        [80, 9],
        [80, 8],
        [80, 8],
      ]),
      [w('a', 'x', 1)],
    );
    expect(r).toEqual({ weight: 80, reps: 9, change: { kind: 'more-reps', from: 8 } });
  });

  it('under bunnen to økter på rad: lett 10 %', () => {
    const s = [
      ...sets('a', 'ex-benkpress', [
        [100, 6],
        [100, 5],
      ]),
      ...sets('b', 'ex-benkpress', [
        [100, 7],
        [100, 6],
      ]),
    ];
    const r = progress('ex-benkpress', 'Stang', 'weight', scheme, s, [w('a', 'x', 1), w('b', 'x', 3)]);
    expect(r).toEqual({ weight: 90, reps: 8, change: { kind: 'deload', from: 100 } });
  });

  it('oppvarming og uferdige økter teller ikke', () => {
    const s = [...sets('a', 'ex-benkpress', [[80, 10]]), { ...sets('a', 'ex-benkpress', [[200, 1]])[0], set_type: 'warmup' }];
    expect(progress('ex-benkpress', 'Stang', 'weight', scheme, s, [w('a', 'x', 1)]).weight).toBe(82.5);
    expect(progress('ex-benkpress', 'Stang', 'weight', scheme, s, [{ ...w('a', 'x', 1), ended_at: null }]).weight).toBeNull();
  });

  it('kroppsvekt: bare flere reps', () => {
    const r = progress(
      'ex-pull-ups',
      'Kroppsvekt',
      'bodyweight',
      scheme,
      sets('a', 'ex-pull-ups', [
        [0, 6],
        [0, 6],
      ]),
      [w('a', 'x', 1)],
    );
    expect(r.reps).toBe(8);
    expect(r.change).toEqual({ kind: 'more-reps', from: 6 });
  });

  it('alternativer: samme muskelgruppe og type, ikke seg selv', () => {
    const base = lib.find((e) => e.id === 'ex-sidehev')!;
    const alts = alternativesFor(base, lib);
    expect(alts.length).toBeGreaterThan(0);
    expect(alts.every((a) => a.muscle_group === base.muscle_group && a.id !== base.id)).toBe(true);
  });

  it('variasjon: tilbehør byttes hver 5. uke, hovedløft aldri', () => {
    expect(weeksSince('2026-01-01T00:00:00Z', new Date('2026-02-12T00:00:00Z'))).toBe(6);
    expect(rotatedExercise('ex-sidehev', true, 0, lib, [])).toBe('ex-sidehev');
    expect(rotatedExercise('ex-sidehev', true, 1, lib, [])).not.toBe('ex-sidehev');
    expect(rotatedExercise('ex-benkpress', false, 3, lib, [])).toBe('ex-benkpress');
  });

  it('dagens plan: dag, sett og reps per øvelse, og hva som er endret', () => {
    const profile = { goal: 'hypertrophy' as const, weekly_target: 4, experience: 'intermediate' as const };
    const program = programById('ul4')!;
    const first = program.routines[0];
    const main = first.exercises.find(([, acc]) => !acc)![0];
    const plan = coachPlan({
      profile,
      since: '2026-03-01T00:00:00Z',
      today: new Date('2026-03-10T00:00:00Z'),
      workouts: [w('a', 'Noe annet', 1)],
      sets: sets('a', main, [
        [60, 10],
        [60, 10],
        [60, 10],
        [60, 10],
      ]),
      library: lib,
    });
    expect(plan.dayName).toBe(first.name);
    const p = plan.exercises.find((e) => e.exerciseId === main)!;
    expect(p).toMatchObject({ sets: 4, reps: 8, repsTop: 10, accessory: false, change: { kind: 'heavier', from: 60 } });
    expect(plan.exercises.length).toBe(first.exercises.length);
  });
});
