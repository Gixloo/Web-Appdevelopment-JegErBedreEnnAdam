import { describe, expect, it } from 'vitest';
import { canLean, missingFor, smartGoal, type BodyInput } from './calorieGoal';

const today = new Date(2026, 10, 30);
const man: BodyInput = { weightKg: 80, heightCm: 180, birthYear: 1996, sex: 'male', trainingDays: 3, everyday: 'sitting', aim: 'maintain' };

describe('smart kalorimål', () => {
  it('uses Mifflin-St Jeor with everyday activity plus training days', () => {
    // BMR = 800 + 1125 − 150 + 5 = 1780; faktor 1,2 + 3 × 0,05 = 1,35; TDEE = 2403
    const g = smartGoal(man, today)!;
    expect(g).toMatchObject({ bmr: 1780, tdee: 2403, factor: 1.35, age: 30, kcal: 2400, protein: 144, floored: false });
  });

  it('adjusts for lean and bulk, with more protein when leaning out', () => {
    expect(smartGoal({ ...man, aim: 'lean' }, today)).toMatchObject({ kcal: 1900, protein: 160 });
    expect(smartGoal({ ...man, aim: 'bulk' }, today)).toMatchObject({ kcal: 2650, protein: 144 });
  });

  it('uses the female formula, and the average without sex', () => {
    const woman = { ...man, weightKg: 62, heightCm: 167, sex: 'female' as const };
    // BMR = 620 + 1043,75 − 150 − 161 = 1352,75 → 1353
    expect(smartGoal(woman, today)?.bmr).toBe(1353);
    expect(smartGoal({ ...man, sex: null }, today)?.bmr).toBe(1697);
  });

  it('never goes below a safe floor when leaning out', () => {
    const small = { ...man, weightKg: 45, heightCm: 150, birthYear: 1960, sex: 'female' as const, trainingDays: 0, aim: 'lean' as const };
    const g = smartGoal(small, today)!;
    expect(g.floored).toBe(true);
    expect(g.kcal).toBe(1200);
  });

  it('does not offer a deficit under 18', () => {
    expect(canLean(2010, today)).toBe(false);
    expect(canLean(2008, today)).toBe(true);
    const teen = smartGoal({ ...man, birthYear: 2010, aim: 'lean' }, today)!;
    expect(teen.kcal).toBe(smartGoal({ ...man, birthYear: 2010, aim: 'maintain' }, today)!.kcal);
  });

  it('says what is missing instead of guessing', () => {
    expect(missingFor({ weightKg: null, heightCm: 180, birthYear: 1996 }, today)).toEqual(['weight']);
    expect(missingFor({ weightKg: 80, heightCm: null, birthYear: null }, today)).toEqual(['height', 'age']);
    expect(smartGoal({ ...man, heightCm: null }, today)).toBeNull();
  });
});
