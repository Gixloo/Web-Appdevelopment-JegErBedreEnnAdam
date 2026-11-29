import { db, now, uuid } from '../dexie';
import type { Bodyweight } from '../types';
import { touched, softDelete } from './shared';
import type { Removed } from './shared';

// ---------- Kroppsvekt ----------

export async function logBodyweight(weightKg: number, date = now()): Promise<void> {
  // Én måling per dag: samme dag erstattes.
  const day = date.slice(0, 10);
  const same = (await db.bodyweights.toArray()).find((b) => !b.deleted && b.date.slice(0, 10) === day);
  await db.bodyweights.put(
    touched<Bodyweight>({ id: same?.id ?? uuid(), date, weight_kg: weightKg, deleted: 0, updated_at: '', dirty: 1 }),
  );
}

export async function deleteBodyweight(id: string): Promise<Removed> {
  const b = await db.bodyweights.get(id);
  return b ? { bodyweights: await softDelete('bodyweights', [b]) } : {};
}
