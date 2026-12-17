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

  it('shows the target for the default person as the headline', async () => {
    const { el } = await render();
    const target = calculateCalories({
      sex: 'male',
      age: 30,
      heightCm: 175,
      weightKg: 70,
      activityId: 'light',
      goal: 'lose',
      paceId: 'steady',
    }).target;
    const hero = el.querySelector('.hero-fig')!.textContent!;
    expect(hero).toContain(formatPlain(target));
    expect(hero).toContain('kcal a day');
  });

  it('lists nine calorie levels with weight change', async () => {
    const { el } = await render();
    const rows = el.querySelectorAll('.levels .row');
    expect(rows.length).toBe(9);
    expect(el.querySelector('.levels')!.textContent).toContain('kg a week');
  });

  it('hides the pace field when the goal is maintain and brings it back for gain', async () => {
    const { el, page, set } = await render();
    await set({ paceId: 'fast' });
    expect(el.querySelector('.pace')).not.toBeNull();
    await set({ goal: 'maintain' });
    expect(el.querySelector('.pace')).toBeNull();
    await set({ goal: 'gain' });
    expect(el.querySelector('.pace')).not.toBeNull();
    await set({ goal: 'lose' });
    expect(page.paceId()).toBe('fast');
  });

  it('warns when the target is under the safe minimum', async () => {
    const { el, set } = await render();
    expect(el.querySelector('.warn')).toBeNull();
    await set({ sex: 'female', kg: 45, activityId: 'sedentary', goal: 'lose', paceId: 'fast' });
    const warn = el.querySelector('.warn');
    expect(warn).not.toBeNull();
    expect(warn!.textContent).toContain('1,200 kcal');
    await set({ goal: 'maintain' });
    expect(el.querySelector('.warn')).toBeNull();
  });

  it('always shows the not-medical-advice note', async () => {
    const { el } = await render();
    expect(el.querySelector('.safe')!.textContent).toContain('not medical advice');
  });

  it('reset restores the defaults', async () => {
    const { page, set } = await render();
    await set({ sex: 'female', age: 50, cm: 160, kg: 90, activityId: 'extra', goal: 'gain', paceId: 'fast' });
    page.reset();
    expect([page.sex(), page.age(), page.cm(), page.kg(), page.activityId(), page.goal(), page.paceId()]).toEqual([
      'male', 30, 175, 70, 'light', 'lose', 'steady',
    ]);
  });

  it('never prints a negative headline, and says no safe target exists', async () => {
    const { el, set } = await render();
    await set({ sex: 'female', age: 100, cm: 100, kg: 20, activityId: 'sedentary', goal: 'lose', paceId: 'steady' });
    const hero = el.querySelector('.hero-fig')!.textContent!;
    expect(hero).not.toContain('-');
    expect(hero).not.toContain('−');
    expect(hero).toContain('No safe target');
    expect(el.querySelector('.warn')).not.toBeNull();
  });

  it('does not tell someone gaining weight to choose a slower pace', async () => {
    const { el, set } = await render();
    await set({ sex: 'female', age: 100, cm: 100, kg: 20, activityId: 'sedentary', goal: 'gain', paceId: 'slow' });
    const warn = el.querySelector('.warn')!;
    expect(warn.textContent).toContain('1,200 kcal');
    expect(warn.textContent).not.toContain('slower pace');
    expect(warn.textContent).toContain('doctor');
  });
});
