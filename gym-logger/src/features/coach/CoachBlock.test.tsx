// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { freshDb, TEST_USER } from '../../test/render';
import { db } from '../../db/dexie';
import { getActiveWorkout, saveProfile, setsForWorkout, workoutExercises } from '../../db/repo';
import { getSetting, setSetting } from '../../lib/settings';
import { programById } from '../../db/programs';
import { CoachBlock } from './CoachBlock';
import { useCoachPlan } from './useCoach';
import { enableCoach } from './actions';

vi.mock('../../auth/AuthProvider', () => ({ useUser: () => TEST_USER }));

function Home() {
  const plan = useCoachPlan();
  return plan ? <CoachBlock plan={plan} /> : <p>Coach er av</p>;
}
function show() {
  render(
    <MemoryRouter initialEntries={['/']}>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/workout" element={<p>Økta</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

/** En ferdig økt der benkpress gikk 60 kg × 10 på alle sett (toppen av intervallet). */
async function history() {
  await db.workouts.add({
    id: 'w1',
    routine_id: null,
    name: 'Gammel økt',
    notes: '',
    started_at: '2026-01-01T10:00:00.000Z',
    ended_at: '2026-01-01T11:00:00.000Z',
    updated_at: '',
    deleted: 0,
    dirty: 0,
  });
  await db.workout_exercises.add({
    id: 'we1',
    workout_id: 'w1',
    exercise_id: 'ex-benkpress',
    position: 0,
    rest_seconds: 120,
    notes: '',
    target_reps: 10,
    updated_at: '',
    deleted: 0,
    dirty: 0,
  });
  for (let i = 0; i < 4; i++)
    await db.sets.add({
      id: `s${i}`,
      workout_exercise_id: 'we1',
      workout_id: 'w1',
      exercise_id: 'ex-benkpress',
      position: i,
      weight: 60,
      reps: 10,
      set_type: 'normal',
      completed_at: '2026-01-01T10:10:00.000Z',
      updated_at: '',
      deleted: 0,
      dirty: 0,
    });
}

describe('RepGrade Coach på Hjem', () => {
  beforeEach(async () => {
    freshDb();
    await saveProfile(TEST_USER.id, { name: 'Ola', goal: 'hypertrophy', weekly_target: 4, experience: 'intermediate' });
  });

  it('er av til den slås på', async () => {
    show();
    expect(await screen.findByText('Coach er av')).toBeTruthy();
    await enableCoach();
    expect(await screen.findByRole('heading', { name: programById('ul4')!.routines[0].name })).toBeTruthy();
  });

  it('viser endringen med grunn, kan angres, og starter økta med vektene fylt inn', async () => {
    await history();
    await enableCoach();
    show();
    // Benkpress: 60 × 10 på alle sett → +2,5 kg
    await screen.findByText(/\+2,5 kg: du klarte alle repsene sist/);
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: /Angre: Benkpress/ }));
    await waitFor(async () => expect(await getSetting('coachUndo')).toHaveLength(1));
    await waitFor(() => expect(screen.queryByText(/\+2,5 kg: du klarte alle/)).toBeNull());
    await setSetting('coachUndo', []);
    await screen.findByText(/\+2,5 kg: du klarte alle/);

    await user.click(screen.getByRole('button', { name: 'Start med Coach' }));
    await screen.findByText('Økta');
    const w = (await getActiveWorkout())!;
    expect(w.name).toBe(programById('ul4')!.routines[0].name);
    const wes = await workoutExercises(w.id);
    const bench = wes.find((x) => x.exercise_id === 'ex-benkpress')!;
    const benchSets = (await setsForWorkout(w.id)).filter((s) => s.workout_exercise_id === bench.id);
    expect(benchSets).toHaveLength(4);
    expect(benchSets.every((s) => s.weight === 62.5 && s.reps === 8)).toBe(true);
    expect(bench.target_reps).toBe(8);
  });
});
