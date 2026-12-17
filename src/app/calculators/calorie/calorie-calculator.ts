import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatSelectModule } from '@angular/material/select';
import { trackCalculation } from '../../core/analytics';
import { formatPlain } from '../../core/formatting/format';
import { NumberField } from '../../shared/forms/number-field';
import { CalcShell } from '../../shared/layout/calc-shell';
import { Explainer } from '../../shared/layout/explainer';
import { ACTIVITY, type Sex } from '../bmr/bmr.engine';
import { calculateCalories, type CalorieOption, type Goal } from './calorie.engine';
import { buildCalorieExplainer } from './calorie.explainer';

const DEFAULTS = {
  sex: 'male' as Sex,
  age: 30,
  cm: 175,
  kg: 70,
  activityId: 'light',
  goal: 'lose' as Goal,
};

@Component({
  selector: 'app-calorie-calculator',
  imports: [
    MatButtonModule,
    MatButtonToggleModule,
    MatFormFieldModule,
    MatIconModule,
    MatSelectModule,
    CalcShell,
    Explainer,
    NumberField,
  ],
  templateUrl: './calorie-calculator.html',
  styleUrl: './calorie-calculator.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CalorieCalculator {
  protected readonly sex = signal<Sex>(DEFAULTS.sex);
  protected readonly age = signal(DEFAULTS.age);
  protected readonly cm = signal(DEFAULTS.cm);
  protected readonly kg = signal(DEFAULTS.kg);
  protected readonly activityId = signal(DEFAULTS.activityId);
  protected readonly goal = signal<Goal>(DEFAULTS.goal);

  protected readonly activities = ACTIVITY;
  protected readonly format = formatPlain;

  private readonly input = computed(() => ({
    sex: this.sex(),
    age: this.age(),
    heightCm: this.cm(),
    weightKg: this.kg(),
    activityId: this.activityId(),
    goal: this.goal(),
  }));

  protected readonly result = computed(() => calculateCalories(this.input()));
  protected readonly targetText = computed(() =>
    this.result().targetPossible ? `${formatPlain(this.result().target)} kcal` : 'No safe target',
  );
  protected readonly barLabel = 'Eat about';
  protected readonly floorFor = computed(() => (this.sex() === 'male' ? 'men' : 'women'));
  protected readonly explainer = computed(() => buildCalorieExplainer(this.input(), this.result()));

  constructor() {
    // Health data: nothing the visitor entered is sent, only that the calculator was used
    trackCalculation('calorie', () => [
      this.sex(),
      this.age(),
      this.cm(),
      this.kg(),
      this.activityId(),
      this.goal(),
    ]);
  }

  protected setSex(next: Sex): void {
    if (next) this.sex.set(next);
  }

  protected setGoal(next: Goal): void {
    if (next) this.goal.set(next);
  }

  /** "0.5 kg/week · about 2.1 kg a month", or nothing for maintenance. */
  protected pace(o: CalorieOption): string {
    if (o.kgPerWeek === 0) return '';
    return `${Math.abs(o.kgPerWeek)} kg/week · about ${formatPlain(Math.abs(o.kgPerMonth), 1)} kg a month`;
  }

  protected reset(): void {
    this.sex.set(DEFAULTS.sex);
    this.age.set(DEFAULTS.age);
    this.cm.set(DEFAULTS.cm);
    this.kg.set(DEFAULTS.kg);
    this.activityId.set(DEFAULTS.activityId);
    this.goal.set(DEFAULTS.goal);
  }
}
