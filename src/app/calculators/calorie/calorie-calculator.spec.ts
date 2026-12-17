import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { formatPlain } from '../../core/formatting/format';
import { CalorieCalculator } from './calorie-calculator';
import { calculateCalories } from './calorie.engine';

describe('CalorieCalculator', () => {
  async function render() {
    await TestBed.configureTestingModule({
      imports: [CalorieCalculator],
      providers: [provideRouter([])],
    }).compileComponents();
    const fixture = TestBed.createComponent(CalorieCalculator);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const page = fixture.componentInstance as any;
    const set = async (values: Record<string, unknown>) => {
      for (const [k, v] of Object.entries(values)) page[k].set(v);
      await fixture.whenStable();
    };
    return { el, page, set };
  }

  const text = (el: Element | null) => el?.textContent ?? '';

  it('shows the target for the default person as the headline', async () => {
    const { el } = await render();
    const target = calculateCalories({
      sex: 'male',
      age: 30,
      heightCm: 175,
      weightKg: 70,
      activityId: 'light',
      goal: 'lose',
    }).target;
    const hero = text(el.querySelector('.hero-fig'));
    expect(hero).toContain(formatPlain(target));
    expect(hero).toContain('kcal a day');
  });

  it('shows the BMR and the calories to keep your weight, with the activity level', async () => {
    const { el } = await render();
    const rows = text(el.querySelector('.rows'));
    expect(rows).toContain('Your BMR');
    expect(rows).toContain('To keep your weight');
    expect(rows).toContain('Lightly active');
  });

  it('shows only loss plans when the goal is lose, each with calories a day and a percentage', async () => {
    const { el } = await render();
    const plans = el.querySelectorAll('.plans .row');
    expect(plans.length).toBe(4);
    const all = text(el.querySelector('.plans'));
    expect(all).toContain('Maintain weight');
    expect(all).toContain('Mild weight loss');
    expect(all).toContain('Extreme weight loss');
    expect(all).toContain('100% of maintenance');
    expect(all).toContain('0.5 kg/week');
    expect(all).toContain('1,717 kcal');
    expect(all).not.toContain('gain');
  });

  it('marks plans under the safe minimum inside the list', async () => {
    const { el } = await render();
    const rows = [...el.querySelectorAll('.plans .row')];
    expect(rows[3].textContent).toContain('Below the safe minimum');
    expect(rows[0].textContent).not.toContain('Below the safe minimum');
    expect(el.querySelector('.plans .plan')).toBeNull(); // the old square tiles are gone
  });

  it('shows only gain plans when the goal is gain', async () => {
    const { el, set } = await render();
    await set({ goal: 'gain' });
    const all = text(el.querySelector('.plans'));
    expect(all).toContain('Mild weight gain');
    expect(all).toContain('Fast weight gain');
    expect(all).not.toContain('loss');
  });

  it('has no pace dropdown and no keep-weight option', async () => {
    const { el } = await render();
    expect(el.querySelector('.pace')).toBeNull();
    expect(text(el.querySelector('form'))).not.toContain('How fast');
    expect(text(el.querySelector('form'))).not.toContain('Keep weight');
    expect(el.querySelectorAll('form mat-button-toggle').length).toBe(4); // sex (2) and goal (2)
  });

  it('warns when the target is under the safe minimum', async () => {
    const { el, set } = await render();
    expect(el.querySelector('.warn')).toBeNull();
    await set({ sex: 'female', kg: 45, activityId: 'sedentary' });
    const warn = el.querySelector('.warn');
    expect(warn).not.toBeNull();
    expect(text(warn)).toContain('1,200 kcal');
  });

  it('never prints a negative headline, and says no safe target exists', async () => {
    const { el, set } = await render();
    await set({ sex: 'female', age: 100, cm: 100, kg: 20, activityId: 'sedentary', goal: 'lose' });
    const hero = text(el.querySelector('.hero-fig'));
    expect(hero).not.toContain('-');
    expect(hero).not.toContain('−');
    expect(hero).toContain('No safe target');
    expect(el.querySelector('.warn')).not.toBeNull();
    expect(text(el.querySelector('.plans'))).not.toContain('-');
    expect(text(el.querySelector('.plans'))).not.toContain('−');
  });

  it('does not tell someone gaining weight to choose a milder plan', async () => {
    const { el, set } = await render();
    await set({ sex: 'female', age: 100, cm: 100, kg: 20, activityId: 'sedentary', goal: 'gain' });
    const warn = text(el.querySelector('.warn'));
    expect(warn).toContain('1,200 kcal');
    expect(warn).not.toContain('milder');
    expect(warn).toContain('doctor');
  });

  it('always shows the not-medical-advice note', async () => {
    const { el } = await render();
    expect(text(el.querySelector('.safe'))).toContain('not medical advice');
  });

  it('reset restores the defaults', async () => {
    const { page, set } = await render();
    await set({ sex: 'female', age: 50, cm: 160, kg: 90, activityId: 'extra', goal: 'gain' });
    page.reset();
    expect([page.sex(), page.age(), page.cm(), page.kg(), page.activityId(), page.goal()]).toEqual([
      'male', 30, 175, 70, 'light', 'lose',
    ]);
  });
});
