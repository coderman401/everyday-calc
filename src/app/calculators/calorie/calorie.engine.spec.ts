import { calculateCalories, type CalorieInput } from './calorie.engine';

const MAN: CalorieInput = {
  sex: 'male',
  age: 30,
  heightCm: 175,
  weightKg: 70,
  activityId: 'moderate',
  goal: 'lose',
};

const TINY = { sex: 'female', age: 100, heightCm: 100, weightKg: 20, activityId: 'sedentary' } as const;

describe('calorie engine', () => {
  it('headline target is the 0.5 kg a week plan for a moderately active man', () => {
    const r = calculateCalories(MAN);
    expect(r.bmr).toBe(1649);
    expect(r.maintenance).toBe(2556);
    expect(r.target).toBe(2006);
    expect(r.deltaKcal).toBe(-550);
    expect(r.kgPerWeek).toBe(-0.5);
    expect(r.belowFloor).toBe(false);
    expect(r.floor).toBe(1500);
  });

  it('loss shows maintenance then mild, standard and extreme weight loss', () => {
    const { options } = calculateCalories(MAN);
    expect(options.map((o) => o.label)).toEqual(['Maintain weight', 'Mild weight loss', 'Weight loss', 'Extreme weight loss']);
    expect(options.map((o) => o.kcal)).toEqual([2556, 2281, 2006, 1456]);
    expect(options.map((o) => o.deltaKcal)).toEqual([0, -275, -550, -1100]);
    expect(options.map((o) => o.kgPerWeek)).toEqual([0, -0.25, -0.5, -1]);
    expect(options.map((o) => o.kgPerMonth)).toEqual([0, -1.1, -2.1, -4.3]);
    expect(options.map((o) => o.percent)).toEqual([100, 89, 78, 57]);
  });

  it('gain shows only gain options', () => {
    const r = calculateCalories({ ...MAN, goal: 'gain' });
    expect(r.options.map((o) => o.label)).toEqual(['Maintain weight', 'Mild weight gain', 'Weight gain', 'Fast weight gain']);
    expect(r.options.map((o) => o.kcal)).toEqual([2556, 2831, 3106, 3656]);
    expect(r.options.every((o) => o.kgPerWeek >= 0)).toBe(true);
    expect(r.target).toBe(3106);
    expect(r.kgPerWeek).toBe(0.5);
  });

  it('loss never contains a gain option', () => {
    expect(calculateCalories(MAN).options.every((o) => o.kgPerWeek <= 0)).toBe(true);
  });

  it('flags options and the target below the floor', () => {
    const r = calculateCalories({ sex: 'female', age: 25, heightCm: 165, weightKg: 60, activityId: 'sedentary', goal: 'lose' });
    expect(r.maintenance).toBe(1614);
    expect(r.options.map((o) => o.kcal)).toEqual([1614, 1339, 1064, 514]);
    expect(r.options.map((o) => o.belowFloor)).toEqual([false, false, true, true]);
    expect(r.target).toBe(1064);
    expect(r.belowFloor).toBe(true);
    expect(r.floor).toBe(1200);
  });

  it('flags maintenance itself when it is under the floor', () => {
    const r = calculateCalories({ sex: 'female', age: 40, heightCm: 140, weightKg: 40, activityId: 'sedentary', goal: 'lose' });
    expect(r.bmr).toBe(914);
    expect(r.maintenance).toBe(1097);
    expect(r.options[0].belowFloor).toBe(true);
  });

  it('says when no target is possible instead of giving a negative one', () => {
    const lose = calculateCalories({ ...TINY, goal: 'lose' });
    expect(lose.target).toBeLessThan(0);
    expect(lose.targetPossible).toBe(false);
    expect(lose.belowFloor).toBe(true);
    expect(lose.options.find((o) => o.id === 'mild')!.possible).toBe(false);
    expect(lose.options[0].possible).toBe(true);
    expect(calculateCalories({ ...TINY, goal: 'gain' }).targetPossible).toBe(true);
    expect(calculateCalories(MAN).targetPossible).toBe(true);
  });

  it('falls back to the first activity for an unknown id', () => {
    const r = calculateCalories({ ...MAN, activityId: 'nope' });
    expect(r.activity.id).toBe('sedentary');
    expect(r.maintenance).toBe(1979);
  });
});
