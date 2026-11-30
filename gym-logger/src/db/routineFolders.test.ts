import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { db, openUserDb } from './dexie';
import {
  applyProgram,
  cleanFolder,
  deleteFolder,
  duplicateRoutine,
  folderNames,
  moveRoutine,
  renameFolder,
  saveRoutine,
  setRoutineFolder,
  sortedRoutines,
} from './repo';
import { programById } from './programs';

let n = 0;
beforeEach(() => {
  openUserDb(`folders-${++n}`);
});

const item = { exercise_id: 'ex-benkpress', target_sets: 3, target_reps: 8, rest_seconds: 90 };
const make = (name: string) => saveRoutine({ name, notes: '' }, [item]);
const folders = async () => Object.fromEntries((await sortedRoutines()).map((r) => [r.name, r.folder ?? null]));

describe('routine folders', () => {
  it('cleans folder names', () => {
    expect(cleanFolder('  Vinter   2026 ')).toBe('Vinter 2026');
    expect(cleanFolder('   ')).toBeNull();
    expect(cleanFolder(null)).toBeNull();
    expect(cleanFolder('x'.repeat(60))).toHaveLength(40);
  });

  it('moves routines into folders, renames, merges and removes folders without losing routines', async () => {
    const push = await make('Push');
    const pull = await make('Pull');
    await make('Bein');
    await setRoutineFolder(push, ' PPL ');
    await setRoutineFolder(pull, 'PPL');
    expect(await folders()).toEqual({ Push: 'PPL', Pull: 'PPL', Bein: null });
    expect((await db.routines.get(push))?.dirty).toBe(1);

    await renameFolder('PPL', 'Push/Pull');
    expect(await folders()).toEqual({ Push: 'Push/Pull', Pull: 'Push/Pull', Bein: null });
    expect(folderNames(await sortedRoutines())).toEqual(['Push/Pull']);

    await deleteFolder('Push/Pull');
    expect(await folders()).toEqual({ Push: null, Pull: null, Bein: null });
    expect(await db.routines.count()).toBe(3);
  });

  it('keeps the folder when a routine is edited or copied', async () => {
    const push = await make('Push');
    await setRoutineFolder(push, 'PPL');
    await saveRoutine({ id: push, name: 'Push A', notes: '' }, [item]);
    const copy = await duplicateRoutine(push);
    expect((await db.routines.get(push))?.folder).toBe('PPL');
    expect((await db.routines.get(copy))?.folder).toBe('PPL');
  });

  it('does not add a folder field to routines that never had one (older servers)', async () => {
    const id = await make('Push');
    expect('folder' in (await db.routines.get(id))!).toBe(false);
  });

  it('moves a routine past the next one in the same folder', async () => {
    const a = await make('A');
    await make('B');
    const c = await make('C');
    await setRoutineFolder(a, 'F');
    await setRoutineFolder(c, 'F');
    await moveRoutine(c, -1);
    expect((await sortedRoutines()).map((r) => r.name)).toEqual(['C', 'B', 'A']);
  });

  it('puts program routines in a folder named after the program', async () => {
    await applyProgram('ul2', 'hypertrophy');
    const names = folderNames(await sortedRoutines());
    expect(names).toEqual([programById('ul2')!.name]);
  });
});
