import type { Exercise, Sex } from '../db/types';
import { countsAsWork, estimate1RM, type SetLike } from './calc';
import { t } from '../i18n';

// Styrkenivå: beste beregnede 1RM i nøkkelløft, delt på kroppsvekt, sammenlignet med standarder.
// Pull-ups, chin-ups og dips måles i stedet i reps med kroppsvekt (vektede sett regnes om), se bodyweightReps.
// Rene funksjoner, ingen database. Live-delen ligger i strengthLive.ts.

export type Category = 'push' | 'pull' | 'legs';
export const CATEGORIES: Category[] = ['push', 'pull', 'legs'];
export const CATEGORY_LABEL: Record<Category, string> = {
  get push() {
    return t('Press', 'Push');
  },
  get pull() {
    return t('Trekk', 'Pull');
  },
  get legs() {
    return t('Bein', 'Legs');
  },
};

export interface Tier {
  index: number; // 0–9
  min: number;
  name: string;
}

const TIER_NAMES: [string, string][] = [
  ['Nybegynner', 'Newbie'],
  ['Rookie', 'Rookie'],
  ['Stamgjest', 'Regular'],
  ['Gymrotte', 'Gym Rat'],
  ['Løfter', 'Lifter'],
  ['Sterk', 'Strong'],
  ['Beist', 'Beast'],
  ['Titan', 'Titan'],
  ['Elite', 'Elite'],
  ['Olympia', 'Olympia'],
];

export const TIER_COUNT = TIER_NAMES.length;

export function tierAt(index: number): Tier {
  const i = Math.max(0, Math.min(TIER_COUNT - 1, index));
  return { index: i, min: i * 10, name: t(...TIER_NAMES[i]) };
}

export function tierFor(score: number): Tier {
  return tierAt(Math.floor(Math.max(0, score) / 10));
}

/** 0–1: hvor langt man er kommet mot neste nivå. 1 på toppnivået. */
export function progressInTier(score: number): number {
  const tier = tierFor(score);
  if (tier.index === TIER_COUNT - 1) return 1;
  return Math.max(0, Math.min(1, (score - tier.min) / 10));
}

// Standarder: 1RM som andel av kroppsvekt ved poengsum 10, 30, 50, 70, 85 og 98
// (nybegynner, novise, middels, avansert, elite og verdensklasse). Olympia (90+) krever
// dermed nær verdensklasse i både press, trekk og bein.
type Anchors = [number, number, number, number, number, number];
const SCORES = [10, 30, 50, 70, 85, 98];

type AnchorId = 'bench' | 'squat' | 'deadlift' | 'ohp' | 'row' | 'pullup' | 'dip' | 'curl';

export const STANDARDS: Record<AnchorId, { male: Anchors; female: Anchors; category: Category }> = {
  bench: { male: [0.5, 0.75, 1.0, 1.5, 1.9, 2.4], female: [0.3, 0.5, 0.8, 1.15, 1.5, 1.85], category: 'push' },
  ohp: { male: [0.35, 0.5, 0.7, 0.95, 1.2, 1.5], female: [0.2, 0.35, 0.5, 0.7, 0.95, 1.2], category: 'push' },
  dip: { male: [1.0, 1.2, 1.45, 1.8, 2.1, 2.5], female: [0.9, 1.05, 1.2, 1.5, 1.8, 2.1], category: 'push' },
  row: { male: [0.5, 0.7, 0.95, 1.3, 1.65, 2.0], female: [0.3, 0.5, 0.75, 1.05, 1.35, 1.7], category: 'pull' },
  pullup: { male: [1.0, 1.12, 1.3, 1.55, 1.85, 2.2], female: [0.9, 1.0, 1.15, 1.4, 1.65, 1.95], category: 'pull' },
  squat: { male: [0.75, 1.15, 1.5, 2.0, 2.6, 3.2], female: [0.5, 0.8, 1.2, 1.7, 2.3, 2.8], category: 'legs' },
  deadlift: { male: [1.0, 1.4, 1.85, 2.5, 3.0, 3.6], female: [0.65, 1.0, 1.45, 2.0, 2.6, 3.2], category: 'legs' },
  // Bicepscurl med manual: 1RM per manual som andel av kroppsvekt. Teller under trekk.
  curl: { male: [0.1, 0.15, 0.22, 0.3, 0.38, 0.48], female: [0.06, 0.09, 0.14, 0.2, 0.26, 0.33], category: 'pull' },
};

/**
 * Kroppsvektløft (pull-ups, chin-ups, dips): strenge reps med bare kroppsvekten ved poeng 10, 30, 50, 70, 85 og 98.
 * Bodyweight lifts are measured in strict reps at bodyweight.
 */
export const REP_STANDARDS: Record<'pullup' | 'dip', { male: Anchors; female: Anchors }> = {
  // Satt slik at sett med bare kroppsvekt opptil 10 reps gir omtrent de samme poengene som før (da som 1RM).
  // Kvinner: 1 strengt rep er et mål i seg selv (poeng 30); 0,5 brukes bare til å tegne kurven.
  pullup: { male: [1, 4, 9, 17, 23, 30], female: [0.5, 1, 4, 11, 16, 22] },
  dip: { male: [3, 10, 18, 28, 36, 45], female: [1, 5, 10, 18, 25, 32] },
};

/** Sets som er mer enn så mye over verdensklasse regnes som tastefeil og teller ikke. */
const IMPLAUSIBLE = 1.5;
/** Høyeste antall reps som brukes til å beregne 1RM. */
export const MAX_REPS = 10;

/**
 * Rangerte øvelser (slug → ankerløft og faktor). Faktoren sier hvor tungt løftet er
 * sammenlignet med ankeret: 0,4 på manualbenk betyr at 40 kg per manual tilsvarer 100 kg benk.
 * `load: 'bw'` betyr at kroppsvekten legges til ekstravekten (pull-ups, dips).
 */
/**
 * Løftene som teller i styrkenivået (19 stk). Alt annet logges som vanlig, men gir ikke nivå.
 */
/** Maskinløft gir høyst dette (toppen av Sterk): stablene varierer for mye fra gym til gym. */
export const MACHINE_CAP = 59.9;

export const RANKED: Record<string, { anchor: AnchorId; factor: number; load?: 'bw'; machine?: true }> = {
  // Press
  benkpress: { anchor: 'bench', factor: 1 },
  skrabenk: { anchor: 'bench', factor: 0.85 },
  'smal-benkpress': { anchor: 'bench', factor: 0.9 },
  militaerpress: { anchor: 'ohp', factor: 1 },
  dips: { anchor: 'dip', factor: 1, load: 'bw' },
  // Manualer: vekten på én manual (40 kg per manual på flat benk ≈ 100 kg benkpress).
  'benkpress-med-manualer': { anchor: 'bench', factor: 0.4 },
  'skrabenk-med-manualer': { anchor: 'bench', factor: 0.35 },
  // Trekk
  // Kroppsvektløft (load 'bw'): måles i reps med kroppsvekt. Chin-ups er litt lettere (10 chin-ups ≈ 8 pull-ups).
  'pull-ups': { anchor: 'pullup', factor: 1, load: 'bw' },
  'chin-ups': { anchor: 'pullup', factor: 1.05, load: 'bw' },
  stangroing: { anchor: 'row', factor: 1 },
  // Nedtrekk: vekta på stabelen tilsvarer omtrent kroppsvekt + ekstravekt i pull-ups.
  nedtrekk: { anchor: 'pullup', factor: 0.95, machine: true },
  'bicepscurl-med-manualer': { anchor: 'curl', factor: 1 },
  // Bein
  kneboy: { anchor: 'squat', factor: 1 },
  markloft: { anchor: 'deadlift', factor: 1 },
  'rumensk-markloft': { anchor: 'deadlift', factor: 0.75 },
  'sumo-markloft': { anchor: 'deadlift', factor: 1 },
  'trap-bar-markloft': { anchor: 'deadlift', factor: 1.05 },
  // Bulgarsk splittbøy: vekten på én manual (ca. 30 % av knebøy per manual).
  'bulgarsk-splittboy': { anchor: 'squat', factor: 0.3 },
  // Maskiner: stablene varierer, så faktorene er grove snitt.
  beinpress: { anchor: 'squat', factor: 2.4, machine: true },
  'hack-squat': { anchor: 'squat', factor: 1.15, machine: true },
  // Beinspark: maskinstabler varierer, men et typisk 1RM er rundt 70 % av knebøy.
  beinspark: { anchor: 'squat', factor: 0.7, machine: true },
};

const slugOf = (exerciseId: string) => exerciseId.replace(/^ex-/, '');
type RepAnchor = keyof typeof REP_STANDARDS;
export const rankOf = (exerciseId: string) => RANKED[slugOf(exerciseId)];
export const isRanked = (exerciseId: string) => !!rankOf(exerciseId);
/** Maskinløft som teller, men høyst til Sterk. */
export const isMachineRanked = (exerciseId: string) => !!rankOf(exerciseId)?.machine;

function anchorsFor(anchor: AnchorId, sex: Sex | null): Anchors {
  return pick(STANDARDS[anchor], sex);
}

function repAnchorsFor(anchor: AnchorId, sex: Sex | null): Anchors {
  return pick(REP_STANDARDS[anchor as RepAnchor], sex);
}

function pick(s: { male: Anchors; female: Anchors }, sex: Sex | null): Anchors {
  if (sex === 'male') return s.male;
  if (sex === 'female') return s.female;
  return s.male.map((m, i) => (m + s.female[i]) / 2) as Anchors;
}

/** Ratio (1RM / kroppsvekt, omregnet til ankerløftet) → poeng 0–100. Lineært mellom ankerpunktene. */
export function scoreFromRatio(ratio: number, anchors: readonly number[]): number {
  if (ratio <= 0) return 0;
  if (ratio <= anchors[0]) return (ratio / anchors[0]) * SCORES[0];
  for (let i = 1; i < anchors.length; i++) {
    if (ratio <= anchors[i])
      return SCORES[i - 1] + ((ratio - anchors[i - 1]) / (anchors[i] - anchors[i - 1])) * (SCORES[i] - SCORES[i - 1]);
  }
  const last = anchors.length - 1;
  const slope = (SCORES[last] - SCORES[last - 1]) / (anchors[last] - anchors[last - 1]);
  return Math.min(100, SCORES[last] + (ratio - anchors[last]) * slope);
}

/** Omvendt: hvilken ratio trengs for en poengsum. */
export function ratioForScore(score: number, anchors: readonly number[]): number {
  if (score <= SCORES[0]) return (score / SCORES[0]) * anchors[0];
  for (let i = 1; i < anchors.length; i++) {
    if (score <= SCORES[i]) return anchors[i - 1] + ((score - SCORES[i - 1]) / (SCORES[i] - SCORES[i - 1])) * (anchors[i] - anchors[i - 1]);
  }
  const last = anchors.length - 1;
  const slope = (anchors[last] - anchors[last - 1]) / (SCORES[last] - SCORES[last - 1]);
  return anchors[last] + (score - SCORES[last]) * slope;
}

export const FALLBACK_BW: Record<'male' | 'female' | 'none', number> = { male: 80, female: 65, none: 72 };
export const fallbackBodyweight = (sex: Sex | null) => FALLBACK_BW[sex ?? 'none'];

export interface LiftScore {
  exerciseId: string;
  category: Category;
  /** Hva løftet måles i: beregnet 1RM i kg, eller reps med kroppsvekt (pull-ups, chin-ups, dips). */
  measure: 'kg' | 'reps';
  /** Beste verdi: beregnet 1RM (kg) eller reps med kroppsvekt (vektede sett omregnet). */
  best: number;
  score: number;
  tier: Tier;
  /** Verdien (samme måling som best) som trengs for neste nivå, eller null på toppen. */
  nextTier: number | null;
  /** Maskinløft (beinpress, hack squat, beinspark, nedtrekk): gir høyst Sterk. */
  machine: boolean;
  /** Maskinløftet har nådd taket (Sterk). */
  capped: boolean;
  /** Trent de siste ACTIVE_DAYS dagene. Løft som ikke er det, vises grått og teller ikke. */
  active: boolean;
  /** Siste gang løftet ble trent (ISO), eller null. */
  lastAt: string | null;
}

export interface StrengthProfile {
  score: number;
  tier: Tier;
  progress: number;
  categories: Record<Category, number>;
  lifts: LiftScore[];
  missing: Category[];
}

type RankSet = SetLike & { exercise_id: string };

/** Vektede kroppsvektsett med minst så mye ekstravekt (andel av kroppsvekt) og høyst MAX_REPS reps regnes også som 1RM. */
export const HEAVY_EXTRA = 0.25;

/**
 * Reps med bare kroppsvekt som et set tilsvarer (pull-ups, chin-ups, dips). Bare kroppsvekt: repsene selv.
 * Med ekstravekt regnes settet om med Epley-kurven (1 rep = 100 %, 10 = 77 %, 31 = 50 % av maks):
 * last × (1 + (reps − 1) / 30) er maks i kroppsvekter, og 1 + 30 × (maks − 1) er reps med kroppsvekt.
 * Chin-ups (faktor 1,05) regnes om til pull-ups. Equivalent reps at bodyweight for a set.
 */
export function bodyweightReps(weight: number, reps: number, bw: number, factor = 1): number {
  if (reps <= 0 || bw <= 0) return 0;
  const load = (bw + Math.max(0, weight)) / bw;
  const max = (load * (1 + (reps - 1) / 30)) / factor;
  return Math.max(0, 1 + 30 * (max - 1));
}

/**
 * Verdien et set gir for løftet: beregnet 1RM i kg, eller for kroppsvektløft reps med kroppsvekt. Tunge vektede
 * kroppsvektsett (minst 25 % ekstra, høyst 10 reps) regnes også som 1RM mot vanlige standarder; det beste teller.
 * 0 når settet ikke teller.
 */
function setValue(s: RankSet, bw: number, sex: Sex | null): number {
  const rank = rankOf(s.exercise_id);
  if (!rank || s.reps <= 0 || bw <= 0) return 0;
  if (rank.load !== 'bw') return s.reps > MAX_REPS ? 0 : estimate1RM(s.weight, s.reps);
  const reps = bodyweightReps(s.weight, s.reps, bw, rank.factor);
  if (s.weight < HEAVY_EXTRA * bw || s.reps > MAX_REPS) return reps;
  const ratioScore = scoreFromRatio(estimate1RM(bw + s.weight, s.reps) / bw / rank.factor, anchorsFor(rank.anchor, sex));
  return Math.max(reps, ratioForScore(ratioScore, repAnchorsFor(rank.anchor, sex)));
}

/**
 * True når settet er urealistisk (mer enn 1,5 × verdensklasse for kroppsvekten), sannsynligvis en tastefeil.
 * For kroppsvektløft: mer enn 1,5 × verdensklasse i reps (f.eks. over 45 pull-ups for menn). Teller ikke i nivået.
 */
export function isImplausible(s: RankSet, bw: number, sex: Sex | null): boolean {
  const rank = rankOf(s.exercise_id);
  if (!rank || bw <= 0 || s.reps <= 0) return false;
  const strict = sex === 'female' ? 'female' : 'male';
  if (rank.load === 'bw') return setValue(s, bw, sex) > repAnchorsFor(rank.anchor, strict)[5] * IMPLAUSIBLE;
  const world = anchorsFor(rank.anchor, strict)[5];
  return s.weight / bw / rank.factor > world * IMPLAUSIBLE;
}

/**
 * Beste verdi per rangert øvelse: 1RM (kg) fra arbeidssett med 1–10 reps, eller reps med kroppsvekt for
 * pull-ups, chin-ups og dips (alle rep-antall). Tastefeil teller ikke.
 */
export function bestLifts(sets: RankSet[], bw: number, sex: Sex | null = null): Map<string, number> {
  const best = new Map<string, number>();
  for (const s of sets) {
    if (!isRanked(s.exercise_id) || !countsAsWork(s) || isImplausible(s, bw, sex)) continue;
    const v = setValue(s, bw, sex);
    if (v > (best.get(s.exercise_id) ?? 0)) best.set(s.exercise_id, v);
  }
  return best;
}

/** Poeng for et løft ut fra beste verdi (1RM i kg, eller reps med kroppsvekt for kroppsvektløft). */
export function liftScore(exerciseId: string, best: number, bw: number, sex: Sex | null): LiftScore | null {
  const rank = rankOf(exerciseId);
  if (!rank || bw <= 0) return null;
  const reps = rank.load === 'bw';
  const anchors = reps ? repAnchorsFor(rank.anchor, sex) : anchorsFor(rank.anchor, sex);
  const raw = scoreFromRatio(reps ? best : best / bw / rank.factor, anchors);
  const machine = !!rank.machine;
  const score = machine ? Math.min(raw, MACHINE_CAP) : raw;
  const tier = tierFor(score);
  const capped = machine && tier.index >= tierFor(MACHINE_CAP).index;
  const next = tier.index < TIER_COUNT - 1 && !capped ? ratioForScore(tier.min + 10, anchors) * (reps ? 1 : rank.factor * bw) : null;
  return {
    exerciseId,
    machine,
    capped,
    category: STANDARDS[rank.anchor].category,
    measure: reps ? 'reps' : 'kg',
    best,
    score,
    tier,
    nextTier: next,
    active: true,
    lastAt: null,
  };
}

/** Et løft må være trent de siste så mange dagene for å telle i nivået. */
export const ACTIVE_DAYS = 30;

/** Siste fullførte arbeidssett per rangert øvelse. */
function lastTrained(sets: RankSet[]): Map<string, string> {
  const last = new Map<string, string>();
  for (const s of sets) {
    if (!isRanked(s.exercise_id) || !countsAsWork(s) || !s.completed_at) continue;
    if (s.completed_at > (last.get(s.exercise_id) ?? '')) last.set(s.exercise_id, s.completed_at);
  }
  return last;
}

export function strengthProfile(
  sets: RankSet[],
  bw: number,
  sex: Sex | null,
  exercises?: Map<string, Exercise>,
  now: number = Date.now(),
): StrengthProfile {
  const last = lastTrained(sets);
  const cutoff = now - ACTIVE_DAYS * 24 * 3600 * 1000;
  const lifts: LiftScore[] = [];
  for (const [id, best] of bestLifts(sets, bw, sex)) {
    if (exercises && !exercises.has(id)) continue;
    const ls = liftScore(id, best, bw, sex);
    if (!ls) continue;
    const lastAt = last.get(id) ?? null;
    lifts.push({ ...ls, lastAt, active: !!lastAt && Date.parse(lastAt) >= cutoff });
  }
  // Aktive løft først (sterkest øverst), så de som ikke teller lenger.
  lifts.sort((a, b) => Number(b.active) - Number(a.active) || b.score - a.score);
  const active = lifts.filter((l) => l.active);
  const categories = { push: 0, pull: 0, legs: 0 } as Record<Category, number>;
  for (const l of active) categories[l.category] = Math.max(categories[l.category], l.score);
  const missing = CATEGORIES.filter((c) => !active.some((l) => l.category === c));
  const score = CATEGORIES.reduce((s, c) => s + categories[c], 0) / CATEGORIES.length;
  return { score, tier: tierFor(score), progress: progressInTier(score), categories, lifts, missing };
}

export interface LevelEvent {
  exerciseId: string;
  before: LiftScore | null;
  after: LiftScore;
  overallBefore: StrengthProfile;
  overallAfter: StrengthProfile;
  weight: number;
  reps: number;
}

/**
 * Sammenligner før og etter et nytt set. Gir en hendelse bare når settet ga ny beste verdi (1RM eller reps)
 * på en rangert øvelse.
 */
export function levelEventFor(
  newSet: RankSet & { id: string },
  allSets: (RankSet & { id: string })[],
  bw: number,
  sex: Sex | null,
): LevelEvent | null {
  if (!isRanked(newSet.exercise_id) || !countsAsWork(newSet)) return null;
  const others = allSets.filter((s) => s.id !== newSet.id);
  const withNew = [...others, newSet];
  const beforeBest = bestLifts(others, bw, sex).get(newSet.exercise_id) ?? 0;
  const afterBest = bestLifts(withNew, bw, sex).get(newSet.exercise_id) ?? 0;
  if (afterBest <= beforeBest + 1e-9) return null;
  const after = liftScore(newSet.exercise_id, afterBest, bw, sex)!;
  return {
    exerciseId: newSet.exercise_id,
    before: beforeBest > 0 ? liftScore(newSet.exercise_id, beforeBest, bw, sex) : null,
    after,
    overallBefore: strengthProfile(others, bw, sex),
    overallAfter: strengthProfile(withNew, bw, sex),
    weight: newSet.weight,
    reps: newSet.reps,
  };
}
