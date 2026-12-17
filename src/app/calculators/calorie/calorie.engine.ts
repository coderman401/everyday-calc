/**
 * Daily calories for a weight goal.
 * Maintenance = BMR × activity factor (see the BMR engine). Body weight changes by about one
 * kilogram for every 7,700 kcal eaten above or below maintenance, so a daily gap of g kcal moves
 * weight by g × 7 ÷ 7,700 kg a week.
 */
import { ACTIVITY, calculateBmr, type Activity, type Sex } from '../bmr/bmr.engine';

export const KCAL_PER_KG = 7700;
/** Gap between rows of the calorie list. */
export const LIST_STEP = 250;
/** Rows of the list on each side of maintenance. */
const LIST_SPAN = 4;

export type Goal = 'lose' | 'maintain' | 'gain';

export interface Pace {
  id: string;
  label: string;
  kgPerWeek: number;
}

export const PACES: readonly Pace[] = [
  { id: 'slow', label: 'Slow', kgPerWeek: 0.25 },
  { id: 'steady', label: 'Steady', kgPerWeek: 0.5 },
  { id: 'faster', label: 'Faster', kgPerWeek: 0.75 },
  { id: 'fast', label: 'Fast', kgPerWeek: 1 },
];

/** Eating under this a day, without medical advice, is not recommended. */
export const MIN_KCAL: Record<Sex, number> = { female: 1200, male: 1500 };

export interface CalorieInput {
  sex: Sex;
  age: number;
  heightCm: number;
  weightKg: number;
  activityId: string;
  goal: Goal;
  paceId: string;
}

export interface CalorieLevel {
  kcal: number;
  /** Calories a day above (+) or below (−) maintenance. */
  deltaKcal: number;
  /** Expected weight change in kg a week, + gain, − loss. */
  kgPerWeek: number;
  /** Expected weight change in kg over 30 days. */
  kgPerMonth: number;
  belowFloor: boolean;
}

export interface CalorieResult {
  bmr: number;
  maintenance: number;
  activity: Activity;
  target: number;
  /** False when the target would be zero or less, which no one can eat. */
  targetPossible: boolean;
  deltaKcal: number;
  kgPerWeek: number;
  /** The target is under the safe minimum (never set for "maintain"). */
  belowFloor: boolean;
  floor: number;
  levels: CalorieLevel[];
}

const SIGN: Record<Goal, number> = { lose: -1, maintain: 0, gain: 1 };

/** Unrounded kg a week for a daily calorie gap. */
export function weeklyChangeKg(deltaKcal: number): number {
  return (deltaKcal * 7) / KCAL_PER_KG;
}

const round = (x: number, places: number): number => Math.round(x * 10 ** places) / 10 ** places + 0;

export function calculateCalories(i: CalorieInput): CalorieResult {
  const { bmr, maintenance: byActivity } = calculateBmr(i.sex, i.age, i.heightCm, i.weightKg);
  const activity = byActivity.find((a) => a.id === i.activityId) ?? byActivity[0];
  const pace = PACES.find((p) => p.id === i.paceId) ?? PACES[1];
  const maintenance = activity.kcal;
  const floor = MIN_KCAL[i.sex];

  const sign = SIGN[i.goal];
  const deltaKcal = sign * Math.round((pace.kgPerWeek * KCAL_PER_KG) / 7);
  const target = maintenance + deltaKcal;

  const levels: CalorieLevel[] = [];
  for (let k = -LIST_SPAN; k <= LIST_SPAN; k++) {
    const delta = k * LIST_STEP;
    const kcal = maintenance + delta;
    if (kcal <= 0) continue;
    levels.push({
      kcal,
      deltaKcal: delta,
      kgPerWeek: round(weeklyChangeKg(delta), 2),
      kgPerMonth: round((delta * 30) / KCAL_PER_KG, 1),
      belowFloor: kcal < floor,
    });
  }

  return {
    bmr,
    maintenance,
    activity: ACTIVITY.find((a) => a.id === activity.id) ?? ACTIVITY[0],
    target,
    targetPossible: target > 0,
    deltaKcal,
    kgPerWeek: sign * pace.kgPerWeek + 0,
    belowFloor: i.goal !== 'maintain' && target < floor,
    floor,
    levels,
  };
}
