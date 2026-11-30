import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { db, openUserDb } from './dexie';
import { addFood, deleteFood, foodForDay, mealFor, recentFoods, restore, suggestedGoal, totals, updateFood } from './repo';
import { cloudPayload } from './consent';

let n = 0;
beforeEach(() => {
  openUserDb(`food-${++n}`);
});

const D = '2026-11-30';

describe('kaloridagbok', () => {
  it('logs food per day, cleans input and sums totals', async () => {
    const a = await addFood({ date: D, meal: 'breakfast', name: '  Havregrøt   med bær ', kcal: 350.44, protein: 12, carbs: 55 });
    await addFood({ date: D, meal: 'lunch', name: 'Kyllingsalat', kcal: 480, protein: 42, fat: 18 });
    await addFood({ date: '2026-11-29', meal: 'dinner', name: 'Pizza', kcal: 900 });
    const day = await foodForDay(D);
    expect(day.map((f) => f.name)).toEqual(['Havregrøt med bær', 'Kyllingsalat']);
    expect(await db.food_entries.get(a)).toMatchObject({ kcal: 350.4, fat: null, dirty: 1 });
    expect(totals(day)).toEqual({ kcal: 830, protein: 54, carbs: 55, fat: 18 });
  });

  it('rejects silly numbers instead of breaking sync', async () => {
    const id = await addFood({ date: D, meal: 'snack', name: '', kcal: -50, protein: Number.NaN });
    expect(await db.food_entries.get(id)).toMatchObject({ name: 'Mat', kcal: 0, protein: null });
    await updateFood(id, { date: D, meal: 'snack', name: 'Banan', kcal: 999999 });
    expect((await db.food_entries.get(id))?.kcal).toBe(20000);
  });

  it('deletes with undo', async () => {
    const id = await addFood({ date: D, meal: 'snack', name: 'Banan', kcal: 105 });
    const removed = await deleteFood(id);
    expect(await foodForDay(D)).toEqual([]);
    await restore(removed);
    expect((await foodForDay(D)).length).toBe(1);
  });

  it('lists recent foods once per name, newest first', async () => {
    await addFood({ date: '2026-11-28', meal: 'snack', name: 'Banan', kcal: 100 });
    await addFood({ date: '2026-11-29', meal: 'lunch', name: 'Kyllingsalat', kcal: 480 });
    await addFood({ date: D, meal: 'snack', name: 'banan', kcal: 105 });
    const r = await recentFoods();
    expect(r.map((f) => [f.name, f.kcal])).toEqual([
      ['banan', 105],
      ['Kyllingsalat', 480],
    ]);
  });

  it('is never sent to the cloud without health consent', () => {
    const row = { id: 'f', date: D, kcal: 100 };
    expect(cloudPayload('food_entries', row, false)).toBeNull();
    expect(cloudPayload('food_entries', row, true)).toEqual(row);
  });

  it('suggests a meal from the clock and goals from bodyweight', () => {
    expect(mealFor(new Date(2026, 10, 30, 7))).toBe('breakfast');
    expect(mealFor(new Date(2026, 10, 30, 12))).toBe('lunch');
    expect(mealFor(new Date(2026, 10, 30, 18))).toBe('dinner');
    expect(mealFor(new Date(2026, 10, 30, 22))).toBe('snack');
    expect(suggestedGoal(80)).toEqual({ kcal: 2650, protein: 144 });
    expect(suggestedGoal(null)).toBeNull();
  });
});
