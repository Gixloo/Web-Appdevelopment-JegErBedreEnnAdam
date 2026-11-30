import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/dexie';
import { useUser } from '../../auth/AuthProvider';
import { useSetting } from '../../lib/settings';
import { smartGoal, type GoalResult } from '../../lib/calorieGoal';
import type { Sex } from '../../db/types';

export interface BodyFacts {
  weightKg: number | null;
  heightCm: number | null;
  birthYear: number | null;
  sex: Sex | null;
  trainingDays: number;
}

/** Siste kroppsvekt (loggen først, så profilen), høyde, fødselsår, kjønn og økter i uka. */
export function useBodyFacts(): BodyFacts | undefined {
  const user = useUser();
  return useLiveQuery(async () => {
    const p = await db.profiles.get(user.id);
    const bw = (await db.bodyweights.toArray()).filter((b) => !b.deleted).sort((a, b) => (a.date < b.date ? 1 : -1))[0];
    return {
      weightKg: bw?.weight_kg ?? p?.bodyweight_kg ?? null,
      heightCm: p?.height_cm ?? null,
      birthYear: p?.birth_year ?? null,
      sex: p?.sex ?? null,
      trainingDays: p?.weekly_target ?? 3,
    };
  }, [user.id]);
}

export interface ActiveGoal {
  kcal: number;
  protein: number | null;
  /** Utregningen, når målet er smart og alt som trengs finnes. */
  smart: GoalResult | null;
}

/** Dagens mål: smart (regnet ut på nytt fra vekt og profil) eller brukerens egne tall. */
export function useFoodGoal(): ActiveGoal | null {
  const goal = useSetting('foodGoal');
  const facts = useBodyFacts();
  if (!goal) return null;
  if (goal.smart && facts) {
    const r = smartGoal({ ...facts, aim: goal.smart.aim, everyday: goal.smart.everyday });
    if (r) return { kcal: r.kcal, protein: r.protein, smart: r };
  }
  return { kcal: goal.kcal, protein: goal.protein, smart: null };
}
