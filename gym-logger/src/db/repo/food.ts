import { db, uuid } from '../dexie';
import type { FoodEntry, Meal } from '../types';
import { alive, softDelete, touched } from './shared';
import type { Removed } from './shared';

// ---------- Kaloridagbok / food log ----------

export const MEALS: Meal[] = ['breakfast', 'lunch', 'dinner', 'snack'];
export const FOOD_NAME_MAX = 80;

export interface FoodInput {
  date: string;
  meal: Meal;
  name: string;
  kcal: number;
  protein?: number | null;
  carbs?: number | null;
  fat?: number | null;
}

/** Tall fra skjemaet: tomt/ugyldig blir null, ellers 0–max med én desimal. */
export function cleanAmount(v: number | null | undefined, max: number): number | null {
  if (v === null || v === undefined || !Number.isFinite(v)) return null;
  return Math.round(Math.min(max, Math.max(0, v)) * 10) / 10;
}

function clean(input: FoodInput): Omit<FoodEntry, 'id' | 'updated_at' | 'deleted' | 'dirty'> {
  return {
    date: input.date,
    meal: MEALS.includes(input.meal) ? input.meal : 'snack',
    name: input.name.replace(/\s+/g, ' ').trim().slice(0, FOOD_NAME_MAX) || 'Mat',
    kcal: cleanAmount(input.kcal, 20000) ?? 0,
    protein: cleanAmount(input.protein, 2000),
    carbs: cleanAmount(input.carbs, 2000),
    fat: cleanAmount(input.fat, 2000),
  };
}

export async function addFood(input: FoodInput): Promise<string> {
  const id = uuid();
  await db.food_entries.put(touched<FoodEntry>({ id, ...clean(input), deleted: 0, updated_at: '', dirty: 1 }));
  return id;
}

export async function updateFood(id: string, input: FoodInput): Promise<void> {
  const prev = await db.food_entries.get(id);
  if (!prev) return;
  await db.food_entries.put(touched({ ...prev, ...clean(input) }));
}

export async function deleteFood(id: string): Promise<Removed> {
  const f = await db.food_entries.get(id);
  return f ? { food_entries: await softDelete('food_entries', [f]) } : {};
}

export async function foodForDay(date: string): Promise<FoodEntry[]> {
  return alive(await db.food_entries.where('date').equals(date).toArray()).sort((a, b) => (a.updated_at < b.updated_at ? -1 : 1));
}

export interface FoodTotals {
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
}

export function totals(entries: Pick<FoodEntry, 'kcal' | 'protein' | 'carbs' | 'fat'>[]): FoodTotals {
  const sum = (k: keyof FoodTotals) => Math.round(entries.reduce((n, e) => n + (e[k] ?? 0), 0) * 10) / 10;
  return { kcal: Math.round(sum('kcal')), protein: sum('protein'), carbs: sum('carbs'), fat: sum('fat') };
}

/** Det du har spist før, nyeste først, én gang per navn: for å legge til igjen med ett trykk. */
export async function recentFoods(limit = 12): Promise<FoodEntry[]> {
  const rows = alive(await db.food_entries.orderBy('date').reverse().limit(400).toArray());
  rows.sort((a, b) => (a.date === b.date ? (a.updated_at < b.updated_at ? 1 : -1) : a.date < b.date ? 1 : -1));
  const seen = new Set<string>();
  const out: FoodEntry[] = [];
  for (const r of rows) {
    const key = r.name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(r);
    if (out.length >= limit) break;
  }
  return out;
}

/** Dagens måltid ut fra klokka: frokost før 10, lunsj før 14, middag før 20, ellers mellommåltid. */
export function mealFor(d: Date): Meal {
  const h = d.getHours();
  if (h >= 5 && h < 10) return 'breakfast';
  if (h >= 10 && h < 14) return 'lunch';
  if (h >= 16 && h < 20) return 'dinner';
  return 'snack';
}

/**
 * Forslag til mål ut fra kroppsvekt: protein 1,8 g/kg (anbefalt område for styrketrening er 1,6–2,2),
 * og et grovt vedlikeholdsanslag på 33 kcal/kg. Bare et utgangspunkt; brukeren justerer selv.
 */
export function suggestedGoal(bodyweightKg: number | null | undefined): { kcal: number; protein: number } | null {
  if (!bodyweightKg || bodyweightKg < 30 || bodyweightKg > 300) return null;
  return { kcal: Math.round((bodyweightKg * 33) / 50) * 50, protein: Math.round(bodyweightKg * 1.8) };
}
