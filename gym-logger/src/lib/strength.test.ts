import { describe, expect, it } from 'vitest';
import {
  bestLifts,
  bodyweightReps,
  REP_STANDARDS,
  STANDARDS,
  levelEventFor,
  liftScore,
  progressInTier,
  ratioForScore,
  scoreFromRatio,
  strengthProfile,
  tierFor,
  fallbackBodyweight,
  RANKED,
} from './strength';

const ANCH = [0.5, 0.75, 1.0, 1.5, 1.9, 2.4];
let id = 0;
const set = (exercise: string, weight: number, reps: number, set_type = 'normal') => ({
  id: `s${++id}`,
  exercise_id: `ex-${exercise}`,
  weight,
  reps,
  set_type,
  completed_at: new Date(Date.now() - 2 * 24 * 3600 * 1000).toISOString(),
});

describe('strength scoring', () => {
  it('interpolates between anchors and extrapolates above elite', () => {
    expect(scoreFromRatio(0.5, ANCH)).toBe(10);
    expect(scoreFromRatio(1.0, ANCH)).toBe(50);
    expect(scoreFromRatio(1.25, ANCH)).toBeCloseTo(60);
    expect(scoreFromRatio(0.25, ANCH)).toBeCloseTo(5);
    expect(scoreFromRatio(1.9, ANCH)).toBeCloseTo(85);
    expect(scoreFromRatio(2.4, ANCH)).toBeCloseTo(98);
    expect(scoreFromRatio(2.5, ANCH)).toBeCloseTo(100);
    expect(scoreFromRatio(5, ANCH)).toBe(100);
    expect(ratioForScore(60, ANCH)).toBeCloseTo(1.25);
  });

  it('maps scores to the ten tiers', () => {
    expect(tierFor(0).index).toBe(0);
    expect(tierFor(9.99).index).toBe(0);
    expect(tierFor(10).index).toBe(1);
    expect(tierFor(89.9).index).toBe(8);
    expect(tierFor(90).name).toBe('Olympia');
    expect(tierFor(100).index).toBe(9);
    expect(progressInTier(65)).toBeCloseTo(0.5);
    expect(progressInTier(95)).toBe(1);
  });

  it('uses different standards per sex, with an in-between scale', () => {
    const m = liftScore('ex-benkpress', 80, 80, 'male')!.score;
    const f = liftScore('ex-benkpress', 80, 80, 'female')!.score;
    const n = liftScore('ex-benkpress', 80, 80, null)!.score;
    expect(m).toBe(50);
    expect(f).toBeGreaterThan(m);
    expect(n).toBeGreaterThan(m);
    expect(n).toBeLessThan(f);
  });

  it('measures pull-ups, chin-ups and dips in reps at bodyweight', () => {
    // Bare kroppsvekt: repsene selv, uansett kroppsvekt
    expect(bestLifts([set('pull-ups', 0, 12)], 80).get('ex-pull-ups')).toBeCloseTo(12);
    expect(bestLifts([set('pull-ups', 0, 12)], 120).get('ex-pull-ups')).toBeCloseTo(12);
    // +20 kg × 6 med 80 kg: 1,25 × (1 + 5/30) = 1,458 kroppsvekter → 1 + 30 × 0,458 ≈ 14,75 reps
    expect(bodyweightReps(20, 6, 80)).toBeCloseTo(14.75);
    // Høye rep-tall teller (ingen grense på 10 reps som for stangløft)
    expect(bestLifts([set('dips', 0, 25)], 80).get('ex-dips')).toBeCloseTo(25);
    // Chin-ups er litt lettere: 10 chin-ups ≈ 8 pull-ups
    expect(bestLifts([set('chin-ups', 0, 10)], 80).get('ex-chin-ups')).toBeCloseTo(8.14, 1);
    const l = liftScore('ex-pull-ups', 9, 80, 'male')!;
    expect(l.measure).toBe('reps');
    expect(l.score).toBe(50);
    expect(l.nextTier).toBeCloseTo(9 + 8 * (10 / 20)); // halvveis mot 17 reps (poeng 70)
    expect(liftScore('ex-dips', 18, 80, 'male')!.score).toBe(50);
    expect(liftScore('ex-pull-ups', 4, 80, 'female')!.score).toBe(50);
    expect(liftScore('ex-pull-ups', 1, 65, 'female')!.score).toBe(30); // første strenge rep
    expect(liftScore('ex-benkpress', 80, 80, 'male')!.measure).toBe('kg');
  });

  it('heavy weighted sets also count against the 1RM standards, the best score wins', () => {
    // +60 kg × 3 med 80 kg: 1RM 140 × 1,1 = 154 kg = 1,925 × kroppsvekt
    const ratioScore = scoreFromRatio((140 * 1.1) / 80, STANDARDS.pullup.male);
    const l = liftScore('ex-pull-ups', bestLifts([set('pull-ups', 60, 3)], 80, 'male').get('ex-pull-ups')!, 80, 'male')!;
    expect(l.score).toBeCloseTo(Math.max(ratioScore, scoreFromRatio(bodyweightReps(60, 3, 80), REP_STANDARDS.pullup.male)));
    expect(l.score).toBeGreaterThan(85);
    // Lett ekstravekt (under 25 % av kroppsvekt) regnes bare i reps
    expect(bestLifts([set('pull-ups', 10, 5)], 80, 'male').get('ex-pull-ups')).toBeCloseTo(bodyweightReps(10, 5, 80));
  });

  it('spamming reps or sets does not help; typos are ignored', () => {
    // Mange sett: bare det beste teller
    const many = Array.from({ length: 50 }, () => set('pull-ups', 0, 8));
    expect(bestLifts(many, 80).get('ex-pull-ups')).toBeCloseTo(8);
    // Over 1,5 × verdensklasse i reps (45 pull-ups for menn) er en tastefeil
    expect(bestLifts([set('pull-ups', 0, 46)], 80, 'male').size).toBe(0);
    expect(bestLifts([set('pull-ups', 0, 40)], 80, 'male').get('ex-pull-ups')).toBeCloseTo(40);
    // Lette sett med mange reps på benk teller fortsatt ikke
    expect(bestLifts([set('benkpress', 40, 30)], 80).size).toBe(0);
  });

  it('scales close variants by their factor (incline bench)', () => {
    const inc = liftScore('ex-skrabenk', 68, 80, 'male')!; // 68 / 0.85 = 80 kg benk
    expect(inc.score).toBeCloseTo(liftScore('ex-benkpress', 80, 80, 'male')!.score);
    expect(inc.nextTier).toBeCloseTo(liftScore('ex-benkpress', 80, 80, 'male')!.nextTier! * 0.85);
  });

  it('ignores warm-ups, high-rep sets and unranked exercises', () => {
    const best = bestLifts([set('benkpress', 200, 1, 'warmup'), set('benkpress', 60, 20), set('sidehev', 20, 10)], 80);
    expect(best.size).toBe(0);
  });

  it('averages push, pull and legs, with a missing category counting as 0', () => {
    const p = strengthProfile([set('benkpress', 80, 1)], 80, 'male');
    expect(p.categories.push).toBe(50);
    expect(p.score).toBeCloseTo(50 / 3);
    expect(p.missing).toEqual(['pull', 'legs']);
    const full = strengthProfile([set('benkpress', 80, 1), set('stangroing', 76, 1), set('markloft', 148, 1)], 80, 'male');
    expect(full.score).toBeCloseTo(50);
    expect(full.tier.index).toBe(5);
    expect(full.missing).toEqual([]);
  });

  it('falls back to a default bodyweight per sex', () => {
    expect(fallbackBodyweight('male')).toBe(80);
    expect(fallbackBodyweight('female')).toBe(65);
    expect(fallbackBodyweight(null)).toBe(72);
  });

  it('only creates a level event for a new best 1RM', () => {
    const old = set('benkpress', 80, 5);
    const lighter = set('benkpress', 70, 5);
    expect(levelEventFor(lighter, [old, lighter], 80, 'male')).toBeNull();
    const warm = set('benkpress', 120, 3, 'warmup');
    expect(levelEventFor(warm, [old, warm], 80, 'male')).toBeNull();
    const heavy = set('benkpress', 100, 5);
    const ev = levelEventFor(heavy, [old, heavy], 80, 'male')!;
    expect(ev.after.score).toBeGreaterThan(ev.before!.score);
    expect(ev.overallAfter.score).toBeGreaterThan(ev.overallBefore.score);
    const first = set('kneboy', 60, 5);
    expect(levelEventFor(first, [first], 80, 'male')!.before).toBeNull();
  });

  it('exactly the chosen lifts count; other machines, dumbbell work and variants give no level', () => {
    const counted = [
      'benkpress',
      'skrabenk',
      'smal-benkpress',
      'militaerpress',
      'benkpress-med-manualer',
      'skrabenk-med-manualer',
      'pull-ups',
      'chin-ups',
      'dips',
      'stangroing',
      'nedtrekk',
      'bicepscurl-med-manualer',
      'kneboy',
      'markloft',
      'rumensk-markloft',
      'beinspark',
      'sumo-markloft',
      'trap-bar-markloft',
      'bulgarsk-splittboy',
      'beinpress',
      'hack-squat',
    ];
    expect(Object.keys(RANKED).sort()).toEqual([...counted].sort());
    for (const slug of [
      'frontboy',
      'pendlay-roing',
      'sittende-militaerpress',
      'box-squat',
      'hip-thrust',
      'sittende-roing',
      'smith-benkpress',
      'skulderpress-med-manualer',
      'bicepscurl-med-stang',
    ])
      expect(liftScore(`ex-${slug}`, 100, 80, 'male'), slug).toBeNull();
  });

  it('dumbbell curl is scored per dumbbell against bodyweight and counts as pull', () => {
    const c = liftScore('ex-bicepscurl-med-manualer', 18, 80, 'male')!; // 18/80 = 0,225 ≈ «middels»
    expect(c.category).toBe('pull');
    expect(c.score).toBeGreaterThan(45);
    expect(c.score).toBeLessThan(55);
  });

  it('lifts not trained in the last 30 days are greyed out and do not count', () => {
    const now = Date.parse('2026-12-31T12:00:00Z');
    const at = (days: number) => new Date(now - days * 24 * 3600 * 1000).toISOString();
    const sets = [
      { ...set('benkpress', 100, 1), completed_at: at(45) },
      { ...set('kneboy', 140, 1), completed_at: at(3) },
    ];
    const p = strengthProfile(sets, 80, 'male', undefined, now);
    expect(p.lifts.find((l) => l.exerciseId === 'ex-benkpress')?.active).toBe(false);
    expect(p.lifts.find((l) => l.exerciseId === 'ex-kneboy')?.active).toBe(true);
    expect(p.categories.push).toBe(0);
    expect(p.missing).toContain('push');
    expect(p.lifts[0].exerciseId).toBe('ex-kneboy'); // aktive først
    // Trener du benk igjen, teller den med en gang
    const again = strengthProfile([...sets, { ...set('benkpress', 60, 5), completed_at: at(1) }], 80, 'male', undefined, now);
    expect(again.categories.push).toBeGreaterThan(0);
  });

  it('machine lifts are capped at Strong and say so', () => {
    const lp = liftScore('ex-beinpress', 600, 80, 'male')!;
    expect(lp.machine).toBe(true);
    expect(lp.capped).toBe(true);
    expect(lp.tier.name).toMatch(/Sterk|Strong/);
    expect(lp.nextTier).toBeNull();
    const low = liftScore('ex-beinpress', 100, 80, 'male')!;
    expect(low.capped).toBe(false);
    expect(liftScore('ex-kneboy', 250, 80, 'male')!.capped).toBe(false);
  });
});
