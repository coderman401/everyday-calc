/**
 * Daily calories for a weight goal.
 * Maintenance = BMR × activity factor (see the BMR engine). Body weight changes by about one
 * kilogram for every 7,700 kcal eaten above or below maintenance, so a daily gap of g kcal moves
 * weight by g × 7 ÷ 7,700 kg a week.
 */
import { ACTIVITY, calculateBmr, type Activity, type Sex } from '../bmr/bmr.engine';

export const KCAL_PER_KG = 7700;

export type Goal = 'lose' | 'gain';

export interface Plan {
  id: string;
  label: string;
  kgPerWeek: number;
}

/** Mild, standard and fast plans for each goal. The standard one is the headline. */
export const PLANS: Record<Goal, readonly Plan[]> = {
  lose: [
    { id: 'mild', label: 'Mild weight loss', kgPerWeek: 0.25 },
    { id: 'standard', label: 'Weight loss', kgPerWeek: 0.5 },
    { id: 'extreme', label: 'Extreme weight loss', kgPerWeek: 1 },
  ],
  gain: [
    { id: 'mild', label: 'Mild weight gain', kgPerWeek: 0.25 },
    { id: 'standard', label: 'Weight gain', kgPerWeek: 0.5 },
    { id: 'extreme', label: 'Fast weight gain', kgPerWeek: 1 },
  ],
};

/** Eating under this a day, without medical advice, is not recommended. */
export const MIN_KCAL: Record<Sex, number> = { female: 1200, male: 1500 };

export interface CalorieInput {
  sex: Sex;
  age: number;
  heightCm: number;
  weightKg: number;
  activityId: string;
  goal: Goal;
}

export interface CalorieOption {
  id: string;
  label: string;
  kcal: number;
  /** Calories a day above (+) or below (−) maintenance. */
  deltaKcal: number;
  /** Expected weight change in kg a week, + gain, − loss. */
  kgPerWeek: number;
  /** Expected weight change in kg over 30 days. */
  kgPerMonth: number;
  /** Share of maintenance calories, rounded. */
  percent: number;
  /** Under the safe minimum. */
  belowFloor: boolean;
  /** False when the calories would be zero or less, which no one can eat. */
  possible: boolean;
}

export interface CalorieResult {
  bmr: number;
  maintenance: number;
  activity: Activity;
  /** Maintenance first, then the plans for the goal. */
  options: CalorieOption[];
  /** The headline: the standard plan. */
  target: number;
  targetPossible: boolean;
  deltaKcal: number;
  kgPerWeek: number;
  /** The headline target is under the safe minimum. */
  belowFloor: boolean;
  floor: number;
}

const SIGN: Record<Goal, number> = { lose: -1, gain: 1 };

/** Unrounded kg a week for a daily calorie gap. */
export function weeklyChangeKg(deltaKcal: number): number {
  return (deltaKcal * 7) / KCAL_PER_KG;
}

/** Rounds, and turns −0 into 0. */
const round = (x: number, places: number): number => Math.round(x * 10 ** places) / 10 ** places + 0;

export function calculateCalories(i: CalorieInput): CalorieResult {
  const { bmr, maintenance: byActivity } = calculateBmr(i.sex, i.age, i.heightCm, i.weightKg);
  const activity = byActivity.find((a) => a.id === i.activityId) ?? byActivity[0];
  const maintenance = activity.kcal;
  const floor = MIN_KCAL[i.sex];
  const sign = SIGN[i.goal];

  const option = (id: string, label: string, kgPerWeek: number): CalorieOption => {
    const deltaKcal = sign * Math.round((kgPerWeek * KCAL_PER_KG) / 7);
    const kcal = maintenance + (kgPerWeek === 0 ? 0 : deltaKcal);
    const delta = kcal - maintenance;
    return {
      id,
      label,
      kcal,
      deltaKcal: delta,
      kgPerWeek: sign * kgPerWeek + 0,
      kgPerMonth: round((delta * 30) / KCAL_PER_KG, 1),
      percent: round((kcal / maintenance) * 100, 0),
      belowFloor: kcal < floor,
      possible: kcal > 0,
    };
  };

  const options = [option('maintain', 'Maintain weight', 0), ...PLANS[i.goal].map((p) => option(p.id, p.label, p.kgPerWeek))];
  const standard = options.find((o) => o.id === 'standard')!;

  return {
    bmr,
    maintenance,
    activity: ACTIVITY.find((a) => a.id === activity.id) ?? ACTIVITY[0],
    options,
    target: standard.kcal,
    targetPossible: standard.possible,
    deltaKcal: standard.deltaKcal,
    kgPerWeek: standard.kgPerWeek,
    belowFloor: standard.belowFloor,
    floor,
  };
}
