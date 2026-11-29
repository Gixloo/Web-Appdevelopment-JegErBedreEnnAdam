import { describe, expect, it } from 'vitest';
import { spineData, type SpineSet, type SpineWorkout } from './spine';

const w = (id: string, day: number, extra: Partial<SpineWorkout> = {}): SpineWorkout => ({
  id,
  name: `Økt ${id}`,
  started_at: `2026-03-${String(day).padStart(2, '0')}T10:00:00.000Z`,
  ended_at: `2026-03-${String(day).padStart(2, '0')}T11:00:00.000Z`,
  deleted: 0,
  ...extra,
});
const s = (workout_id: string, weight: number, reps: number, extra: Partial<SpineSet> = {}): SpineSet => ({
  workout_id,
  weight,
  reps,
  completed_at: '2026-03-01T10:10:00.000Z',
  deleted: 0,
  set_type: 'normal',
  ...extra,
});

describe('spineData', () => {
  it('eldste til venstre, bare ferdige og ikke slettede økter', () => {
    const plates = spineData([w('b', 3), w('a', 1), w('x', 2, { deleted: 1 }), w('live', 4, { ended_at: null })], [], new Set());
    expect(plates.map((p) => p.id)).toEqual(['a', 'b']);
  });

  it('størrelse etter volum: største = 1, lette er synlige, oppvarming og uferdige teller ikke', () => {
    const plates = spineData(
      [w('a', 1), w('b', 2), w('c', 3)],
      [s('a', 100, 10), s('b', 25, 10), s('b', 500, 10, { set_type: 'warmup' }), s('b', 500, 10, { completed_at: null }), s('c', 0, 10)],
      new Set(),
    );
    expect(plates.map((p) => p.volume)).toEqual([1000, 250, 0]);
    expect(plates[0].size).toBe(1);
    expect(plates[1].size).toBeCloseTo(0.35 + 0.65 * 0.5);
    expect(plates[2].size).toBe(0.35);
  });

  it('markerer økter med rekord, og tar bare de siste', () => {
    const many = Array.from({ length: 40 }, (_, i) => w(`w${i}`, (i % 28) + 1, { started_at: new Date(2026, 0, i + 1).toISOString() }));
    const plates = spineData(many, [], new Set(['w39']), 30);
    expect(plates).toHaveLength(30);
    expect(plates[0].id).toBe('w10');
    expect(plates.at(-1)).toMatchObject({ id: 'w39', pr: true });
  });
});
