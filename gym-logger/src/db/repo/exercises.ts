import { db, uuid } from '../dexie';
import type { Exercise } from '../types';
import { touched, softDelete } from './shared';
import type { Removed } from './shared';

// ---------- Øvelser ----------

type ExerciseFields = Pick<Exercise, 'name' | 'muscle_group' | 'equipment'> & { kind?: Exercise['kind'] };

export async function createExercise(e: ExerciseFields): Promise<string> {
  const id = uuid();
  await db.exercises.add(touched<Exercise>({ kind: 'weight', ...e, id, custom: 1, deleted: 0, updated_at: '', dirty: 1 }));
  return id;
}

/** Endrer en egen øvelse. Innebygde øvelser kan ikke endres. */
export async function updateExercise(id: string, patch: ExerciseFields) {
  await db.transaction('rw', db.exercises, async () => {
    const e = await db.exercises.get(id);
    if (e?.custom) await db.exercises.put(touched({ ...e, ...patch, name: patch.name.trim() || e.name }));
  });
}

/** Skjuler en egen øvelse. Historikken beholdes, og slettingen kan angres. */
export async function deleteExercise(id: string): Promise<Removed> {
  const e = await db.exercises.get(id);
  return e?.custom ? { exercises: await softDelete('exercises', [e]) } : {};
}
