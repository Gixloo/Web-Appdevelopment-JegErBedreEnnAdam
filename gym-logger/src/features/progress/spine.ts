// «Barbell Spine»: de siste øktene som vektskiver på en stang. Ren funksjon, testet i spine.test.ts.
// Skivestørrelse = volum (relativt til den største), ring = økta hadde en rekord. Neste planlagte økt
// står til høyre som en stiplet skive. The last sessions as plates on a bar: size = volume, ring = PR.

export interface SpineWorkout {
  id: string;
  name: string;
  started_at: string;
  ended_at: string | null;
  deleted: 0 | 1;
}
export interface SpineSet {
  workout_id: string;
  weight: number;
  reps: number;
  completed_at: string | null;
  deleted: 0 | 1;
  set_type?: string;
}
export interface SpinePlate {
  id: string;
  name: string;
  date: string;
  volume: number;
  /** 0–1: radius relativt til største skive (minst 0,35, så lette økter også synes). */
  size: number;
  pr: boolean;
}

export const SPINE_MAX = 30;

export function spineData(workouts: SpineWorkout[], sets: SpineSet[], prWorkoutIds: Set<string>, max = SPINE_MAX): SpinePlate[] {
  const done = workouts
    .filter((w) => !w.deleted && w.ended_at)
    .sort((a, b) => (a.started_at < b.started_at ? -1 : 1))
    .slice(-max);
  const ids = new Set(done.map((w) => w.id));
  const vol = new Map<string, number>();
  for (const s of sets) {
    if (s.deleted || !s.completed_at || !ids.has(s.workout_id) || s.set_type === 'warmup') continue;
    vol.set(s.workout_id, (vol.get(s.workout_id) ?? 0) + Math.max(0, s.weight) * Math.max(0, s.reps));
  }
  const biggest = Math.max(0, ...done.map((w) => vol.get(w.id) ?? 0));
  return done.map((w) => {
    const volume = vol.get(w.id) ?? 0;
    return {
      id: w.id,
      name: w.name,
      date: w.started_at,
      volume,
      size: biggest > 0 ? 0.35 + 0.65 * Math.sqrt(volume / biggest) : 0.35,
      pr: prWorkoutIds.has(w.id),
    };
  });
}
