import { formatPlain } from '../../core/formatting/format';
import type { ExplainerContent } from '../../shared/layout/explainer';
import { ACTIVITY, SEX_OFFSET } from '../bmr/bmr.engine';
import { KCAL_PER_KG, MIN_KCAL, PACES, type CalorieInput, type CalorieResult } from './calorie.engine';

const kcal = (n: number) => `${formatPlain(n)} kcal`;

export function buildCalorieExplainer(i: CalorieInput, r: CalorieResult): ExplainerContent {
  const offset = SEX_OFFSET[i.sex];
  const signed = offset > 0 ? `+ ${offset}` : `− ${-offset}`;
  const gap = Math.abs(r.deltaKcal);
  const verb = i.goal === 'lose' ? 'lose' : 'gain';
  const week = formatPlain(Math.abs(r.kgPerWeek), 2);

  const targetStep =
    i.goal === 'maintain'
      ? { label: 'Daily gap', value: 'Keeping your weight, so no change is applied' }
      : {
          label: 'Daily gap',
          value: `${week} kg a week × ${formatPlain(KCAL_PER_KG)} ÷ 7 = ${kcal(gap)} a day`,
        };

  return {
    blocks: [
      {
        type: 'text',
        heading: 'What this calculator does',
        body: [
          'It first estimates the calories your body needs to keep its weight, from your sex, age, height, weight and how active you are. It then moves that figure down to lose weight or up to gain it, by the amount that matches the pace you choose.',
          'The list shows what each calorie level would do to your weight, so you can see the trade-off before picking a target. Everything is an estimate: bodies differ, and real weight change is rarely a straight line.',
        ],
      },
      {
        type: 'formula',
        heading: 'The formulas',
        lines: [
          'BMR = 10 × weight + 6.25 × height − 5 × age + 5 (men)',
          'BMR = 10 × weight + 6.25 × height − 5 × age − 161 (women)',
          'Maintenance = BMR × activity factor',
          `Daily gap = kg per week × ${formatPlain(KCAL_PER_KG)} ÷ 7`,
          'Target = maintenance − daily gap (lose) or + daily gap (gain)',
        ],
        where: [
          { sym: 'weight', meaning: 'in kilograms' },
          { sym: 'height', meaning: 'in centimetres' },
          { sym: 'age', meaning: 'in years' },
        ],
      },
      {
        type: 'steps',
        heading: 'Your numbers, step by step',
        steps: [
          {
            label: `BMR (${i.sex})`,
            value: `10 × ${i.weightKg} + 6.25 × ${i.heightCm} − 5 × ${i.age} ${signed} = ${kcal(r.bmr)}`,
          },
          {
            label: 'Maintenance',
            value: `${formatPlain(r.bmr)} × ${r.activity.factor} (${r.activity.label.toLowerCase()}) = ${kcal(r.maintenance)}`,
          },
          targetStep,
          {
            label: 'Daily target',
            value:
              i.goal === 'maintain'
                ? `${kcal(r.maintenance)}, the same as maintenance`
                : r.targetPossible
                  ? `${formatPlain(r.maintenance)} ${i.goal === 'lose' ? '−' : '+'} ${formatPlain(gap)} = ${kcal(r.target)}`
                  : `${formatPlain(r.maintenance)} − ${formatPlain(gap)} is below zero, so there is no safe target`,
          },
          ...(i.goal === 'maintain'
            ? []
            : [{ label: 'Expected change', value: `about ${week} kg a week, or ${formatPlain((gap * 30) / KCAL_PER_KG, 1)} kg a month, to ${verb}` }]),
        ],
      },
      {
        type: 'table',
        heading: 'Activity factors',
        intro: 'Pick the row that matches a normal week, not your best one.',
        columns: ['Activity level', 'What it means', 'Factor'],
        rows: ACTIVITY.map((a) => [a.label, a.hint, String(a.factor)]),
      },
      {
        type: 'table',
        heading: 'Weight change at each pace',
        columns: ['Pace', 'Change a week', 'Calories a day from maintenance'],
        rows: PACES.map((p) => [p.label, `${p.kgPerWeek} kg`, kcal(Math.round((p.kgPerWeek * KCAL_PER_KG) / 7))]),
      },
      {
        type: 'text',
        heading: 'Why 7,700 kcal is one kilogram',
        body: [
          'A kilogram of body fat holds roughly 7,700 kcal of energy. Eating about that much less than you use over a week or a month tends to lose about a kilogram; eating that much more tends to gain about a kilogram. It is a rule of thumb, not a law.',
          'In practice the first weeks of a diet often show more change because of water, and later weeks show less because a lighter body burns less. Treat the list as a guide and adjust after a few weeks of real results.',
        ],
      },
      {
        type: 'list',
        heading: 'Eating safely',
        intro: 'These calories are an estimate for healthy adults.',
        items: [
          `This calculator warns when a target is under ${kcal(MIN_KCAL[i.sex])} a day, the minimum usually advised for ${i.sex === 'male' ? 'men' : 'women'}. Going lower without medical supervision is not recommended.`,
          'A slower pace is easier to keep and to eat well on.',
          'If you are under 18, pregnant, breastfeeding, or have a medical condition, ask a doctor or dietitian before changing how much you eat.',
          'This is not medical advice.',
        ],
      },
      {
        type: 'faq',
        heading: 'Common questions',
        items: [
          {
            q: 'How many calories should I eat to lose weight?',
            a: 'Eat below your maintenance calories. A gap of about 550 kcal a day is a common choice and lines up with roughly 0.5 kg a week. Stay above the safe minimum for your sex unless a doctor says otherwise.',
          },
          {
            q: 'Why is 0.5 kg a week a common pace?',
            a: 'It is large enough to see progress and small enough that most people can keep it up without feeling very hungry or losing muscle. Faster paces are harder to sustain.',
          },
          {
            q: 'Why does weight loss slow down over time?',
            a: 'A lighter body burns fewer calories, so the same intake leaves a smaller gap. Recalculate with your new weight every few weeks.',
          },
          {
            q: 'Is the list exact?',
            a: 'No. It applies the same 7,700 kcal rule to every row. Your own result depends on your body, sleep, activity, and how accurately you count what you eat.',
          },
        ],
      },
    ],
  };
}
