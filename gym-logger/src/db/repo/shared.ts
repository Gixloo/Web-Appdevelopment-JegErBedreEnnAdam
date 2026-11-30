import { db, now } from '../dexie';

/** Markerer en rad som endret, så den blir med i neste synk. */
export function touched<T extends object>(row: T): T & { updated_at: string; dirty: 1 } {
  return { ...row, updated_at: now(), dirty: 1 };
}

export const alive = <T extends { deleted: 0 | 1 }>(rows: T[]) => rows.filter((r) => !r.deleted);

/** Hvilke rader en sletting markerte som slettet, så den kan angres nøyaktig. */
export type Removed = Partial<
  Record<
    'workouts' | 'workout_exercises' | 'sets' | 'routines' | 'routine_exercises' | 'bodyweights' | 'food_entries' | 'exercises',
    string[]
  >
>;

/** Angrer en sletting: radene blir synlige igjen (og synkes som endret). */
export async function restore(removed: Removed) {
  for (const [table, ids] of Object.entries(removed) as [keyof Removed, string[]][]) {
    if (!ids?.length) continue;
    const t = db.table(table);
    const rows = (await t.bulkGet(ids)).filter(Boolean);
    await t.bulkPut(rows.map((r) => touched({ ...r, deleted: 0 as const })));
  }
}

/** Myk-sletter radene som ikke allerede er slettet, og returnerer id-ene. */
export async function softDelete<T extends { id: string; deleted: 0 | 1 }>(table: string, rows: T[]): Promise<string[]> {
  const live = rows.filter((r) => !r.deleted);
  await db.table(table).bulkPut(live.map((r) => touched({ ...r, deleted: 1 as const })));
  return live.map((r) => r.id);
}
