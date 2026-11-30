// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { freshDb, TEST_USER } from '../../test/render';
import { db } from '../../db/dexie';
import { addExerciseToWorkout, setsForWorkout, startWorkout, updateSet } from '../../db/repo';
import { getSetting, setSetting } from '../../lib/settings';
import { NextSetBar } from './NextSetBar';

vi.mock('../../auth/AuthProvider', () => ({ useUser: () => TEST_USER }));
vi.mock('../../lib/strengthLive', () => ({ celebrateSet: vi.fn() }));
vi.mock('../../lib/push', () => ({ scheduleRestAlarm: vi.fn(), cancelRestAlarm: vi.fn() }));

const show = (path = '/workout') =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <NextSetBar />
    </MemoryRouter>,
  );

async function workout() {
  const w = await startWorkout({ name: 'Push' });
  await addExerciseToWorkout(w, 'ex-benkpress', { sets: 2, restSeconds: 90 });
  const sets = (await setsForWorkout(w)).sort((a, b) => a.position - b.position);
  for (const s of sets) await updateSet(s.id, { weight: 80, reps: 5 });
  return sets;
}

describe('NextSetBar', () => {
  beforeEach(() => {
    freshDb();
  });

  it('ett trykk fullfører neste sett og starter pausen', async () => {
    const [first, second] = await workout();
    show();
    const done = await screen.findByRole('button', { name: /Ferdig sett: .* sett 1/ });
    expect(screen.getByText('80 kg × 5')).toBeTruthy();
    await userEvent.setup().click(done);
    await waitFor(async () => expect((await db.sets.get(first.id))?.completed_at).toBeTruthy());
    expect((await db.sets.get(second.id))?.completed_at ?? null).toBeNull();
    await waitFor(async () => expect((await getSetting('restTimer'))?.total).toBe(90));
  });

  it('skjules under pausen og utenfor økta', async () => {
    await workout();
    show('/progress');
    await new Promise((r) => setTimeout(r, 80));
    expect(screen.queryByRole('button', { name: /Ferdig sett/ })).toBeNull();
  });

  it('skjules mens pausen går', async () => {
    await workout();
    await setSetting('restTimer', { endAt: Date.now() + 60_000, total: 60 });
    show();
    await new Promise((r) => setTimeout(r, 80));
    expect(screen.queryByRole('button', { name: /Ferdig sett/ })).toBeNull();
  });

  it('ikke for tomme sett (de fylles inn i raden først)', async () => {
    const w = await startWorkout({ name: 'Tom' });
    await addExerciseToWorkout(w, 'ex-benkpress', { sets: 1 });
    const [s] = await setsForWorkout(w);
    await updateSet(s.id, { weight: 0, reps: 0 });
    show();
    await new Promise((r) => setTimeout(r, 80));
    expect(screen.queryByRole('button', { name: /Ferdig sett/ })).toBeNull();
  });
});
