import { calculateCalories, type CalorieInput } from './calorie.engine';
import { buildCalorieExplainer } from './calorie.explainer';

const MAN: CalorieInput = {
  sex: 'male',
  age: 30,
  heightCm: 175,
  weightKg: 70,
  activityId: 'moderate',
  goal: 'lose',
  paceId: 'steady',
};

const build = (i: CalorieInput) => buildCalorieExplainer(i, calculateCalories(i));

describe('calorie explainer', () => {
  it('has the blocks in order', () => {
    expect(build(MAN).blocks.map((b) => b.heading)).toEqual([
      'What this calculator does',
      'The formulas',
      'Your numbers, step by step',
      'Activity factors',
      'Weight change at each pace',
      'Why 7,700 kcal is one kilogram',
      'Eating safely',
      'Common questions',
    ]);
  });

  it('works the target step by step', () => {
    const steps = build(MAN).blocks.find((b) => b.type === 'steps');
    expect(steps?.type === 'steps' && steps.steps.some((s) => s.value.includes('2,006 kcal'))).toBe(true);
    expect(steps?.type === 'steps' && steps.steps.some((s) => s.value.includes('2,556 kcal'))).toBe(true);
  });

  it('shows the safety floor for the chosen sex', () => {
    const items = (i: CalorieInput) => {
      const b = build(i).blocks.find((x) => x.heading === 'Eating safely');
      return b?.type === 'list' ? b.items.join(' ') : '';
    };
    expect(items(MAN)).toContain('1,500 kcal');
    expect(items({ ...MAN, sex: 'female' })).toContain('1,200 kcal');
  });

  it('for the maintain goal says no change is applied', () => {
    const steps = build({ ...MAN, goal: 'maintain' }).blocks.find((b) => b.type === 'steps');
    expect(steps?.type === 'steps' && steps.steps.some((s) => s.value.includes('no change'))).toBe(true);
  });

  it('has at least four questions', () => {
    const faq = build(MAN).blocks.find((b) => b.type === 'faq');
    expect(faq?.type === 'faq' && faq.items.length).toBeGreaterThanOrEqual(4);
  });
});
