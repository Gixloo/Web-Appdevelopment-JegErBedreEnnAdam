import { useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/dexie';
import { getProfile } from '../../db/repo';
import { useUser } from '../../auth/AuthProvider';
import { useSetting } from '../../lib/settings';
import { coachPlan, type CoachPlan, type PlannedExercise } from '../../lib/coach';

/** Nøkkel for en endring som kan angres. Key of an undoable change. */
export const undoKey = (plan: CoachPlan, e: PlannedExercise) => `${plan.dayName}:${e.baseId}`;

/** Bruker en angret endring: tilbake til vekten/repsene/øvelsen fra før. Applies an undone change. */
export function withUndo(plan: CoachPlan, undone: string[]): CoachPlan {
  return {
    ...plan,
    exercises: plan.exercises.map((e) => {
      if (!e.change || !undone.includes(undoKey(plan, e))) return e;
      const from = e.change.from;
      switch (e.change.kind) {
        case 'heavier':
        case 'deload':
          return { ...e, weight: typeof from === 'number' ? from : e.weight, change: null };
        case 'more-reps':
          return { ...e, reps: typeof from === 'number' ? from : e.reps, change: null };
        case 'rotated':
          return { ...e, exerciseId: e.baseId, change: null };
        default:
          return e;
      }
    }),
  };
}

/** Dagens Coach-økt, eller null når Coach er av. Today's Coach plan, or null when Coach is off. */
export function useCoachPlan(): CoachPlan | null | undefined {
  const user = useUser();
  const coach = useSetting('coach');
  const undone = useSetting('coachUndo');
  const data = useLiveQuery(async () => {
    const [profile, workouts, sets, library] = await Promise.all([
      getProfile(user.id),
      db.workouts.toArray(),
      db.sets.toArray(),
      db.exercises.toArray(),
    ]);
    return { profile, workouts: workouts.filter((w) => !w.deleted), sets: sets.filter((s) => !s.deleted), library };
  }, [user.id]);
  return useMemo(() => {
    if (!coach) return null;
    if (!data?.profile) return undefined;
    const plan = coachPlan({
      profile: { goal: data.profile.goal, weekly_target: data.profile.weekly_target, experience: data.profile.experience },
      since: coach.since,
      today: new Date(),
      workouts: data.workouts,
      sets: data.sets,
      library: data.library,
    });
    return withUndo(plan, undone);
  }, [coach, data, undone]);
}
