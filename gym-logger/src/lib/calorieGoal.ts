// Smart kalorimål: regner ut et dagsmål fra vekt, høyde, alder, kjønn, hverdagsaktivitet og treningsdager.
// Alt regnes ut på telefonen. Et grovt anslag, ikke medisinske råd; brukeren kan alltid sette egne mål.
//
// - Hvileforbrenning (BMR): Mifflin-St Jeor (1990), den mest brukte formelen for friske voksne.
//     menn:    10 × kg + 6,25 × cm − 5 × alder + 5
//     kvinner: 10 × kg + 6,25 × cm − 5 × alder − 161
//     uten oppgitt kjønn: snittet (−78)
// - Dagsforbruk (TDEE) = BMR × aktivitetsfaktor. Faktoren er hverdagen (1,2 / 1,375 / 1,55) pluss 0,05 per
//   treningsdag i uka (maks 6), så 3 økter i uka og en stillesittende jobb gir 1,35.
// - Mål: gå ned (lean) −20 %, holde vekten ±0, bygge (bulk) +10 %. Aldri under en trygg nedre grense.
// - Protein: 2,0 g/kg når du går ned (for å beholde muskler), ellers 1,8 g/kg (anbefalt område 1,6–2,2).
// - Under 18 år: ikke underskudd. Kroppen vokser fortsatt; snakk med helsesykepleier eller lege først.
//
// Smart calorie goal from weight, height, age, sex, everyday activity and training days, computed on the device.

import type { Sex } from '../db/types';

export type Aim = 'lean' | 'maintain' | 'bulk';
export type Everyday = 'sitting' | 'light' | 'active';

export const AIMS: Aim[] = ['lean', 'maintain', 'bulk'];
export const EVERYDAY: Everyday[] = ['sitting', 'light', 'active'];

export const AIM_FACTOR: Record<Aim, number> = { lean: 0.8, maintain: 1, bulk: 1.1 };
export const EVERYDAY_FACTOR: Record<Everyday, number> = { sitting: 1.2, light: 1.375, active: 1.55 };
const PER_TRAINING_DAY = 0.05;
/** Nedre grense for dagsmålet ved underskudd. Lower bound for a deficit goal. */
export const FLOOR: Record<'male' | 'female' | 'unknown', number> = { male: 1500, female: 1200, unknown: 1350 };

export interface BodyInput {
  weightKg: number | null | undefined;
  heightCm: number | null | undefined;
  birthYear: number | null | undefined;
  sex: Sex | null | undefined;
  trainingDays: number;
  everyday: Everyday;
  aim: Aim;
}

export type Missing = 'weight' | 'height' | 'age';

export interface GoalResult {
  kcal: number;
  protein: number;
  bmr: number;
  tdee: number;
  factor: number;
  age: number;
  /** Underskuddet ble løftet til den trygge nedre grensen. */
  floored: boolean;
}

export const ageFrom = (birthYear: number, today = new Date()) => today.getFullYear() - birthYear;

/** Hva som mangler for å regne ut et mål. What is missing to compute a goal. */
export function missingFor(i: Pick<BodyInput, 'weightKg' | 'heightCm' | 'birthYear'>, today = new Date()): Missing[] {
  const out: Missing[] = [];
  if (!i.weightKg || i.weightKg < 30 || i.weightKg > 300) out.push('weight');
  if (!i.heightCm || i.heightCm < 120 || i.heightCm > 230) out.push('height');
  const age = i.birthYear ? ageFrom(i.birthYear, today) : 0;
  if (age < 13 || age > 100) out.push('age');
  return out;
}

/** Underskudd er ikke lov under 18 år. A deficit is not offered under 18. */
export const canLean = (birthYear: number | null | undefined, today = new Date()) => !!birthYear && ageFrom(birthYear, today) >= 18;

const round50 = (n: number) => Math.round(n / 50) * 50;

/** Dagsmålet, eller null hvis noe mangler. The daily goal, or null when something is missing. */
export function smartGoal(i: BodyInput, today = new Date()): GoalResult | null {
  if (missingFor(i, today).length) return null;
  const w = i.weightKg!;
  const age = ageFrom(i.birthYear!, today);
  const sexTerm = i.sex === 'male' ? 5 : i.sex === 'female' ? -161 : -78;
  const bmr = 10 * w + 6.25 * i.heightCm! - 5 * age + sexTerm;
  const factor = EVERYDAY_FACTOR[i.everyday] + PER_TRAINING_DAY * Math.min(6, Math.max(0, i.trainingDays));
  const tdee = bmr * factor;
  const aim: Aim = i.aim === 'lean' && age < 18 ? 'maintain' : i.aim;
  let kcal = round50(tdee * AIM_FACTOR[aim]);
  let floored = false;
  if (aim === 'lean') {
    const floor = Math.max(FLOOR[i.sex ?? 'unknown'], round50(bmr));
    if (kcal < floor) {
      kcal = floor;
      floored = true;
    }
  }
  const protein = Math.round(w * (aim === 'lean' ? 2.0 : 1.8));
  return { kcal, protein, bmr: Math.round(bmr), tdee: Math.round(tdee), factor: Math.round(factor * 1000) / 1000, age, floored };
}
