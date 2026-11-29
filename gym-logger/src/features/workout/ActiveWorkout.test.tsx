// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useParams } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { freshDb, TEST_USER } from '../../test/render';
import { db } from '../../db/dexie';
import { addExerciseToWorkout, setsForWorkout, startWorkout } from '../../db/repo';
import { getSetting, setSetting } from '../../lib/settings';
import { ActiveWorkout } from './ActiveWorkout';

vi.mock('../../auth/AuthProvider', () => ({ useUser: () => TEST_USER }));
vi.mock('../../lib/strengthLive', () => ({ celebrateSet: vi.fn() }));
vi.mock('../../lib/push', () => ({ scheduleRestAlarm: vi.fn(), cancelRestAlarm: vi.fn() }));
vi.mock('../../lib/storage', () => ({ requestPersist: vi.fn() }));

function Summary() {
  return <div>Oppsummering {useParams().id}</div>;
}

async function open(workoutId: string) {
  const w = (await db.workouts.get(workoutId))!;
  render(
    <MemoryRouter initialEntries={['/workout']}>
      <Routes>
        <Route path="/workout" element={<ActiveWorkout workout={w} />} />
        <Route path="/summary/:id" element={<Summary />} />
        <Route path="/" element={<div>Hjem</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

async function workoutWithSets(n = 2) {
  const w = await startWorkout({ name: 'Push' });
  await addExerciseToWorkout(w, 'ex-benkpress', { sets: n });
  return w;
}

describe('ActiveWorkout', () => {
  beforeEach(() => {
    freshDb();
  });

  it('kan ikke lagres før et set er gjort', async () => {
    const w = await workoutWithSets();
    await open(w);
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Avslutt' }));
    expect((screen.getByRole('button', { name: 'Lagre økt' }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('markerer neste set og lagrer økta med navn og notat', async () => {
    const w = await workoutWithSets();
    await open(w);
    const user = userEvent.setup();
    await waitFor(() => expect(document.querySelectorAll('[data-set-row]')).toHaveLength(2));
    const [first, second] = (await setsForWorkout(w)).sort((a, b) => a.position - b.position);
    expect(document.querySelector('[aria-current="step"] [data-field="weight"]')).toBeTruthy();

    await user.type(screen.getByLabelText('Vekt set 1 (kg)'), '80');
    await user.type(screen.getByLabelText('Reps set 1'), '5{Enter}');
    await waitFor(async () => expect((await db.sets.get(first.id))?.completed_at).toBeTruthy());
    // «Du er her» flytter seg til neste set
    await waitFor(() =>
      expect(document.querySelector('[aria-current="step"]')?.querySelector('[data-field="weight"]')?.getAttribute('aria-label')).toBe(
        'Vekt set 2 (kg)',
      ),
    );

    const name = screen.getByLabelText('Navn på økt');
    await user.clear(name);
    await user.type(name, 'Bryst og skuldre');
    await user.click(screen.getByRole('button', { name: 'Avslutt' }));
    await user.type(screen.getByPlaceholderText('Hvordan gikk det?'), 'Tung dag');
    await user.click(screen.getByRole('button', { name: 'Lagre økt' }));

    expect(await screen.findByText(`Oppsummering ${w}`)).toBeTruthy();
    const saved = await db.workouts.get(w);
    expect(saved).toMatchObject({ name: 'Bryst og skuldre', notes: 'Tung dag' });
    expect(saved?.ended_at).toBeTruthy();
    // Uferdige set lagres ikke som gjort
    expect((await db.sets.get(second.id))?.completed_at ?? null).toBeNull();
  });

  it('forkaster økta og stopper pausen', async () => {
    const w = await workoutWithSets(1);
    await setSetting('restTimer', { endAt: Date.now() + 60_000, total: 60 });
    await open(w);
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Avslutt' }));
    await user.click(screen.getByRole('button', { name: 'Forkast økt' }));
    expect(await screen.findByText('Hjem')).toBeTruthy();
    expect((await db.workouts.get(w))?.deleted).toBe(1);
    expect(await getSetting('restTimer')).toBeNull();
  });
});
