// RepGrade Coach: lager dagens økt automatisk. Ren logikk uten database, testet i coach.test.ts.
//
// - Programmet velges ut fra mål, økter i uka og erfaring (samme bibliotek som «Finn et program»).
// - Neste dag i programmet følger etter siste Coach-økt.
// - Vekt og reps: dobbel progresjon. Klarte du toppen av rep-intervallet på alle arbeidssett, øker vekten ett
//   steg. Ellers samme vekt og ett rep til. Står du fast to økter på rad under bunnen, lettes vekten 10 %.
// - Variasjon: tilbehørsøvelser byttes hver 5. uke (hovedløftene står fast), til en lignende øvelse for samme
//   muskelgruppe. «Bytt for meg» i økta bruker de samme alternativene.
//
// RepGrade Coach builds today's workout: program choice, next day, double progression with deloads,
// and accessory rotation every 5 weeks. Pure logic, no database.

import type { Equipment, Exercise, ExerciseKind, Experience, Goal } from '../db/types';
import { programById, recommendedProgramId, type Program } from '../db/programs';
import { stepFor } from './progression';

export const ROTATION_WEEKS = 5;
const DELOAD = 0.9;

export interface CoachProfile {
  goal: Goal;
  weekly_target: number;
  experience: Experience;
}

/** Et ferdig arbeidssett fra historikken. */
export interface CoachSet {
  workout_id: string;
  exercise_id: string;
  weight: number;
  reps: number;
  set_type: string;
  completed_at: string | null;
}

export interface CoachWorkout {
  id: string;
  name: string;
  started_at: string;
  ended_at: string | null;
}

export type ChangeKind = 'heavier' | 'more-reps' | 'deload' | 'rotated' | 'new';

export interface PlannedExercise {
  exerciseId: string;
  /** Øvelsen i programmet før en eventuell variasjonsbytte. */
  baseId: string;
  accessory: boolean;
  sets: number;
  reps: number;
  /** Øvre grense i rep-intervallet (dobbel progresjon). Lik reps for styrke. */
  repsTop: number;
  rest: number;
  /** Arbeidsvekt i kg, eller null når det ikke finnes historikk (du velger selv). */
  weight: number | null;
  change: { kind: ChangeKind; from?: number | string | null } | null;
}

export interface CoachPlan {
  programId: string;
  programName: string;
  dayIndex: number;
  dayName: string;
  exercises: PlannedExercise[];
}

/** Sett, reps og hvile for hovedløft og tilbehør etter mål og erfaring. */
export function coachScheme(goal: Goal, experience: Experience, accessory: boolean) {
  const sets = experience === 'beginner' ? 3 : accessory ? 3 : 4;
  if (goal === 'strength')
    return accessory ? { sets, reps: 8, top: 10, rest: 90 } : { sets: experience === 'beginner' ? 3 : 5, reps: 5, top: 5, rest: 180 };
  if (goal === 'endurance') return { sets, reps: 12, top: 15, rest: 60 };
  if (goal === 'hypertrophy') return accessory ? { sets, reps: 10, top: 12, rest: 75 } : { sets, reps: 8, top: 10, rest: 120 };
  return accessory ? { sets, reps: 10, top: 12, rest: 75 } : { sets, reps: 6, top: 8, rest: 120 };
}

export function coachProgram(p: CoachProfile): Program {
  const id = recommendedProgramId(p.weekly_target, p.experience, p.goal);
  return programById(id)!;
}

/**
 * Programdagene i brukerens rekkefølge. Ukjente navn i `order` hoppes over, og dager som mangler legges bakerst,
 * så rekkefølgen tåler at programmet endres. Program days in the user's order.
 */
export function orderedDays(program: Program, order?: string[] | null): Program['routines'] {
  const days = [...program.routines];
  if (!order?.length) return days;
  const pos = (name: string) => {
    const i = order.indexOf(name);
    return i < 0 ? order.length + days.findIndex((d) => d.name === name) : i;
  };
  return days.sort((a, b) => pos(a.name) - pos(b.name));
}

/** Brukerens valg av neste dag: gjelder til en økt med det navnet er fullført etter at valget ble gjort. */
export interface NextChoice {
  day: string;
  at: string;
}

/**
 * Hvilken dag som står for tur (indeks i `days`): brukerens valg hvis det fortsatt gjelder, ellers dagen etter
 * siste ferdige økt med et av dagnavnene. Which day is next: the user's pick while it still applies, else the day after the last one.
 */
export function nextDayIndex(program: Program, workouts: CoachWorkout[], order?: string[] | null, choice?: NextChoice | null): number {
  const names = orderedDays(program, order).map((d) => d.name);
  if (choice && names.includes(choice.day)) {
    const done = workouts.some((w) => w.ended_at && w.name === choice.day && w.started_at > choice.at);
    if (!done) return names.indexOf(choice.day);
  }
  const last = workouts.filter((w) => w.ended_at && names.includes(w.name)).sort((a, b) => (a.started_at < b.started_at ? 1 : -1))[0];
  if (!last) return 0;
  return (names.indexOf(last.name) + 1) % names.length;
}

/** Lignende øvelser: samme muskelgruppe og type, nærmest utstyr først. Brukes til variasjon og «Bytt for meg». */
export function alternativesFor(
  ex: Pick<Exercise, 'id' | 'muscle_group' | 'equipment' | 'kind'>,
  library: Exercise[],
  exclude: string[] = [],
): Exercise[] {
  const kind: ExerciseKind = ex.kind ?? 'weight';
  return library
    .filter((e) => !e.custom && !e.deleted && e.id !== ex.id && !exclude.includes(e.id))
    .filter((e) => e.muscle_group === ex.muscle_group && (e.kind ?? 'weight') === kind)
    .sort((a, b) => Number(b.equipment === ex.equipment) - Number(a.equipment === ex.equipment) || a.id.localeCompare(b.id));
}

/** Hele uker siden Coach ble slått på. */
export function weeksSince(since: string, today: Date): number {
  return Math.max(0, Math.floor((today.getTime() - new Date(since).getTime()) / (7 * 86_400_000)));
}

/** Tilbehør byttes hver ROTATION_WEEKS uke: blokk 0 er programmets øvelse, blokk 1 første alternativ osv. */
export function rotatedExercise(baseId: string, accessory: boolean, block: number, library: Exercise[], taken: string[]): string {
  if (!accessory || block === 0) return baseId;
  const base = library.find((e) => e.id === baseId);
  if (!base) return baseId;
  const alts = alternativesFor(base, library, taken);
  if (!alts.length) return baseId;
  const options = [baseId, ...alts.slice(0, 2).map((a) => a.id)];
  return options[block % options.length];
}

/** Arbeidssettene (ikke oppvarming) fra hver ferdige økt med øvelsen, nyeste først. */
function sessions(exerciseId: string, sets: CoachSet[], workouts: CoachWorkout[]): CoachSet[][] {
  const done = new Map(workouts.filter((w) => w.ended_at).map((w) => [w.id, w.started_at]));
  const by = new Map<string, CoachSet[]>();
  for (const s of sets) {
    if (s.exercise_id !== exerciseId || !s.completed_at || s.set_type === 'warmup' || !done.has(s.workout_id)) continue;
    by.set(s.workout_id, [...(by.get(s.workout_id) ?? []), s]);
  }
  return [...by.entries()].sort((a, b) => (done.get(a[0])! < done.get(b[0])! ? 1 : -1)).map(([, v]) => v);
}

const roundTo = (kg: number, step: number) => Math.max(0, Math.round(kg / step) * step);

/** Dobbel progresjon for én øvelse ut fra historikken. */
export function progress(
  exerciseId: string,
  equipment: Equipment | undefined,
  kind: ExerciseKind,
  scheme: { reps: number; top: number },
  sets: CoachSet[],
  workouts: CoachWorkout[],
): { weight: number | null; reps: number; change: PlannedExercise['change'] } {
  const hist = sessions(exerciseId, sets, workouts);
  const step = stepFor(equipment, 'kg');
  if (!hist.length) return { weight: null, reps: scheme.reps, change: { kind: 'new' } };
  const last = hist[0];
  const top = Math.max(...last.map((s) => s.weight));
  const work = last.filter((s) => s.weight === top);
  const minReps = Math.min(...work.map((s) => s.reps));
  // Kroppsvekt/tid: bare reps (eller sekunder) opp
  if (kind !== 'weight') {
    const reps = minReps >= scheme.top ? scheme.top + 1 : Math.max(scheme.reps, minReps + 1);
    return { weight: top || null, reps, change: reps > minReps ? { kind: 'more-reps', from: minReps } : null };
  }
  if (minReps >= scheme.top) {
    return { weight: roundTo(top + step, step), reps: scheme.reps, change: { kind: 'heavier', from: top } };
  }
  // Under bunnen to økter på rad med samme (eller tyngre) vekt: lett 10 %
  const prev = hist[1];
  const failed = (ss: CoachSet[]) =>
    Math.min(...ss.filter((s) => s.weight === Math.max(...ss.map((x) => x.weight))).map((s) => s.reps)) < scheme.reps;
  if (prev && failed(last) && failed(prev) && Math.max(...prev.map((s) => s.weight)) <= top) {
    return { weight: roundTo(top * DELOAD, step), reps: scheme.reps, change: { kind: 'deload', from: top } };
  }
  const reps = Math.min(scheme.top, Math.max(scheme.reps, minReps + 1));
  return { weight: top, reps, change: reps > minReps ? { kind: 'more-reps', from: minReps } : null };
}

export interface CoachInput {
  profile: CoachProfile;
  since: string;
  today: Date;
  workouts: CoachWorkout[];
  sets: CoachSet[];
  library: Exercise[];
  /** Brukerens rekkefølge på dagene (dagnavn). The user's order of days. */
  order?: string[] | null;
  /** Brukerens valg av neste dag. The user's pick of the next day. */
  next?: NextChoice | null;
}

/** Dagens økt fra Coach. */
export function coachPlan(input: CoachInput): CoachPlan {
  const program = coachProgram(input.profile);
  return planForDay(input, program, nextDayIndex(program, input.workouts, input.order, input.next));
}

/** Hele programmet: planen for hver dag i brukerens rekkefølge, og hvilken som står for tur. The whole program. */
export function coachProgramPlan(input: CoachInput): { programId: string; programName: string; nextIndex: number; days: CoachPlan[] } {
  const program = coachProgram(input.profile);
  const days = orderedDays(program, input.order);
  return {
    programId: program.id,
    programName: program.name,
    nextIndex: nextDayIndex(program, input.workouts, input.order, input.next),
    days: days.map((_, i) => planForDay(input, program, i)),
  };
}

/** Planen for én dag (indeks i brukerens rekkefølge). The plan for one day. */
function planForDay(input: CoachInput, program: Program, dayIndex: number): CoachPlan {
  const { profile, since, today, workouts, sets, library } = input;
  const day = orderedDays(program, input.order)[dayIndex];
  const block = Math.floor(weeksSince(since, today) / ROTATION_WEEKS);
  const taken = day.exercises.map(([id]) => id);
  const exercises: PlannedExercise[] = day.exercises.map(([baseId, accessory]) => {
    const exerciseId = rotatedExercise(baseId, accessory, block, library, taken);
    const ex = library.find((e) => e.id === exerciseId);
    const scheme = coachScheme(profile.goal, profile.experience, accessory);
    const p = progress(exerciseId, ex?.equipment, ex?.kind ?? 'weight', scheme, sets, workouts);
    const rotated = exerciseId !== baseId;
    return {
      exerciseId,
      baseId,
      accessory,
      sets: scheme.sets,
      reps: p.reps,
      repsTop: scheme.top,
      rest: scheme.rest,
      weight: p.weight,
      change: rotated ? { kind: 'rotated', from: baseId } : p.change,
    };
  });
  return { programId: program.id, programName: program.name, dayIndex, dayName: day.name, exercises };
}
