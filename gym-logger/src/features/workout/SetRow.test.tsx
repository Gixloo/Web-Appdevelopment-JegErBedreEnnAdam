// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { freshDb, renderWithRouter, TEST_USER } from '../../test/render';
import { db } from '../../db/dexie';
import { addExerciseToWorkout, setsForWorkout, startWorkout } from '../../db/repo';
import { SetRow } from './SetRow';

vi.mock('../../auth/AuthProvider', () => ({ useUser: () => TEST_USER }));
vi.mock('../../lib/strengthLive', () => ({ celebrateSet: vi.fn() }));

async function firstSet() {
  const w = await startWorkout();
  await addExerciseToWorkout(w, 'ex-benkpress', { sets: 2 });
  return (await setsForWorkout(w)).sort((a, b) => a.position - b.position);
}

describe('SetRow', () => {
  beforeEach(() => {
    freshDb();
  });

  it('lagrer vekt og reps, og fullfører settet med Enter', async () => {
    const [s] = await firstSet();
    const onCompleted = vi.fn();
    renderWithRouter(<SetRow set={s} label={1} unit="kg" onCompleted={onCompleted} onMenu={() => {}} />);
    const user = userEvent.setup();
    await user.type(screen.getByLabelText('Vekt set 1 (kg)'), '82,5');
    await user.type(screen.getByLabelText('Reps set 1'), '8{Enter}');
    await waitFor(() => expect(onCompleted).toHaveBeenCalledOnce());
    const saved = await db.sets.get(s.id);
    expect(saved).toMatchObject({ weight: 82.5, reps: 8 });
    expect(saved?.completed_at).toBeTruthy();
    expect(saved?.dirty).toBe(1);
  });

  it('haken fullfører, og et nytt trykk angrer', async () => {
    const [s] = await firstSet();
    const onCompleted = vi.fn();
    const { rerender } = renderWithRouter(<SetRow set={s} label={1} unit="kg" onCompleted={onCompleted} onMenu={() => {}} />);
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: /Fullfør set 1/ }));
    await waitFor(async () => expect((await db.sets.get(s.id))?.completed_at).toBeTruthy());
    expect(onCompleted).toHaveBeenCalledOnce();
    rerender(<SetRow set={(await db.sets.get(s.id))!} label={1} unit="kg" onCompleted={onCompleted} onMenu={() => {}} />);
    await user.click(screen.getByRole('button', { name: 'Angre set 1' }));
    await waitFor(async () => expect((await db.sets.get(s.id))?.completed_at).toBeNull());
  });

  it('viser forrige gang og fyller inn når du trykker på den', async () => {
    const [s] = await firstSet();
    const previous = { ...s, weight: 70, reps: 10 };
    renderWithRouter(<SetRow set={s} label={1} unit="kg" previous={previous} onCompleted={() => {}} onMenu={() => {}} />);
    await userEvent.setup().click(screen.getByRole('button', { name: /Bruk forrige/ }));
    await waitFor(async () => expect(await db.sets.get(s.id)).toMatchObject({ weight: 70, reps: 10 }));
  });

  it('viser vekten i lbs og lagrer i kg', async () => {
    const [s] = await firstSet();
    renderWithRouter(<SetRow set={s} label={1} unit="lbs" onCompleted={() => {}} onMenu={() => {}} />);
    const user = userEvent.setup();
    const field = screen.getByLabelText('Vekt set 1 (lbs)');
    await user.type(field, '100');
    await user.tab();
    await waitFor(async () => expect((await db.sets.get(s.id))?.weight).toBeCloseTo(45.36, 1));
  });
});
