// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { freshDb } from '../test/render';
import { addExerciseToWorkout, startWorkout, updateSet, setsForWorkout } from '../db/repo';
import { setSetting } from '../lib/settings';
import { SessionBar } from './SessionBar';

function show(path: string) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/workout" element={<div>Økta</div>} />
        <Route path="*" element={<div>Side</div>} />
      </Routes>
      <SessionBar />
    </MemoryRouter>,
  );
}

describe('SessionBar', () => {
  beforeEach(() => {
    freshDb();
  });

  it('vises ikke uten en pågående økt', async () => {
    show('/');
    await new Promise((r) => setTimeout(r, 50));
    expect(screen.queryByRole('button', { name: /Til økta/ })).toBeNull();
  });

  it('viser økta og neste sett, og tar deg tilbake til økta', async () => {
    const w = await startWorkout({ name: 'Push' });
    await addExerciseToWorkout(w, 'ex-benkpress', { sets: 2 });
    const [s] = (await setsForWorkout(w)).sort((a, b) => a.position - b.position);
    await updateSet(s.id, { weight: 80, reps: 5 });
    show('/progress');
    const bar = await screen.findByRole('button', { name: 'Til økta: Push' });
    expect(bar.textContent).toMatch(/Neste: .*80 kg × 5/);
    await userEvent.setup().click(bar);
    expect(await screen.findByText('Økta')).toBeTruthy();
    // Ikke på selve økta
    expect(screen.queryByRole('button', { name: /Til økta/ })).toBeNull();
  });

  it('vises ikke på Hjem (der står økta allerede)', async () => {
    const w = await startWorkout({ name: 'Push' });
    await addExerciseToWorkout(w, 'ex-benkpress', { sets: 1 });
    show('/');
    await new Promise((r) => setTimeout(r, 100));
    expect(screen.queryByRole('button', { name: /Til økta/ })).toBeNull();
  });

  it('viker for hvilenedtellingen', async () => {
    const w = await startWorkout({ name: 'Push' });
    await addExerciseToWorkout(w, 'ex-benkpress', { sets: 1 });
    show('/progress');
    await screen.findByRole('button', { name: /Til økta/ });
    await setSetting('restTimer', { endAt: Date.now() + 60_000, total: 60 });
    await waitFor(() => expect(screen.queryByRole('button', { name: /Til økta/ })).toBeNull());
  });
});
