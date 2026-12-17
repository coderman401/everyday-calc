import { calculateCalories, type CalorieInput } from './calorie.engine';

const MAN: CalorieInput = {
  sex: 'male',
  age: 30,
  heightCm: 175,
  weightKg: 70,
  activityId: 'moderate',
  goal: 'lose',
  paceId: 'steady',
};

describe('calorie engine', () => {
  it('lose steady for a moderately active man', () => {
    const r = calculateCalories(MAN);
    expect(r.bmr).toBe(1649);
    expect(r.maintenance).toBe(2556);
    expect(r.target).toBe(2006);
    expect(r.deltaKcal).toBe(-550);
    expect(r.kgPerWeek).toBe(-0.5);
    expect(r.belowFloor).toBe(false);
    expect(r.floor).toBe(1500);
  });

  it('gain faster adds the daily gap', () => {
    const r = calculateCalories({ ...MAN, goal: 'gain', paceId: 'faster' });
    expect(r.target).toBe(3381);
    expect(r.deltaKcal).toBe(825);
    expect(r.kgPerWeek).toBe(0.75);
  });

  it('maintain ignores the pace', () => {
    const r = calculateCalories({ ...MAN, goal: 'maintain', paceId: 'fast' });
    expect(r.target).toBe(2556);
    expect(r.deltaKcal).toBe(0);
    expect(r.kgPerWeek).toBe(0);
    expect(r.belowFloor).toBe(false);
  });

  it('lists nine levels from 1000 below to 1000 above maintenance', () => {
    const { levels } = calculateCalories(MAN);
    expect(levels.map((l) => l.kcal)).toEqual([1556, 1806, 2056, 2306, 2556, 2806, 3056, 3306, 3556]);
    expect(levels[0]).toMatchObject({ deltaKcal: -1000, kgPerWeek: -0.91, kgPerMonth: -3.9 });
    expect(levels[5]).toMatchObject({ deltaKcal: 250, kgPerWeek: 0.23, kgPerMonth: 1.0 });
    expect(levels[4]).toMatchObject({ deltaKcal: 0, kgPerWeek: 0, kgPerMonth: 0 });
  });

  it('flags a target and rows below the floor', () => {
    const r = calculateCalories({
      sex: 'female',
      age: 25,
      heightCm: 165,
      weightKg: 60,
      activityId: 'sedentary',
      goal: 'lose',
      paceId: 'fast',
    });
    expect(r.maintenance).toBe(1614);
    expect(r.target).toBe(514);
    expect(r.belowFloor).toBe(true);
    expect(r.floor).toBe(1200);
    const low = (kcal: number) => r.levels.find((l) => l.kcal === kcal)!.belowFloor;
    expect([614, 864, 1114].map(low)).toEqual([true, true, true]);
    expect(low(1364)).toBe(false);
  });

  it('does not flag the target when the goal is maintain', () => {
    const r = calculateCalories({
      sex: 'female',
      age: 40,
      heightCm: 140,
      weightKg: 40,
      activityId: 'sedentary',
      goal: 'maintain',
      paceId: 'steady',
    });
    expect(r.bmr).toBe(914);
    expect(r.maintenance).toBe(1097);
    expect(r.belowFloor).toBe(false);
    expect(r.levels.find((l) => l.kcal === 1097)!.belowFloor).toBe(true);
  });

  it('never lists zero or negative calories', () => {
    const r = calculateCalories({
      sex: 'female',
      age: 100,
      heightCm: 100,
      weightKg: 20,
      activityId: 'sedentary',
      goal: 'lose',
      paceId: 'steady',
    });
    expect(r.levels.every((l) => l.kcal > 0)).toBe(true);
    expect(r.levels.length).toBeLessThan(9);
  });

  it('falls back to the first activity and the steady pace for unknown ids', () => {
    const r = calculateCalories({ ...MAN, activityId: 'nope', paceId: 'nope' });
    expect(r.activity.id).toBe('sedentary');
    expect(r.maintenance).toBe(1979);
    expect(r.deltaKcal).toBe(-550);
  });

  it('says when no target is possible instead of giving a negative one', () => {
    const tiny = { sex: 'female', age: 100, heightCm: 100, weightKg: 20, activityId: 'sedentary', paceId: 'steady' } as const;
    const lose = calculateCalories({ ...tiny, goal: 'lose' });
    expect(lose.target).toBeLessThan(0);
    expect(lose.targetPossible).toBe(false);
    expect(lose.belowFloor).toBe(true);
    expect(calculateCalories({ ...tiny, goal: 'gain' }).targetPossible).toBe(true);
    expect(calculateCalories(MAN).targetPossible).toBe(true);
  });
});
