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
import { PACES, calculateCalories, type CalorieLevel, type Goal } from './calorie.engine';
import { buildCalorieExplainer } from './calorie.explainer';

const DEFAULTS = {
  sex: 'male' as Sex,
  age: 30,
  cm: 175,
  kg: 70,
  activityId: 'light',
  goal: 'lose' as Goal,
  paceId: 'steady',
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
  protected readonly paceId = signal(DEFAULTS.paceId);

  protected readonly activities = ACTIVITY;
  protected readonly paces = PACES;
  protected readonly format = formatPlain;

  private readonly input = computed(() => ({
    sex: this.sex(),
    age: this.age(),
    heightCm: this.cm(),
    weightKg: this.kg(),
    activityId: this.activityId(),
    goal: this.goal(),
    paceId: this.paceId(),
  }));

  protected readonly result = computed(() => calculateCalories(this.input()));
  protected readonly targetText = computed(() =>
    this.result().targetPossible ? `${formatPlain(this.result().target)} kcal` : 'No safe target',
  );
  protected readonly barLabel = computed(() => (this.goal() === 'maintain' ? 'To keep your weight' : 'Eat about'));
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
      this.paceId(),
    ]);
  }

  protected setSex(next: Sex): void {
    if (next) this.sex.set(next);
  }

  protected setGoal(next: Goal): void {
    if (next) this.goal.set(next);
  }

  /** "550 below maintenance", "Maintenance" or "250 above maintenance". */
  protected relation(l: CalorieLevel): string {
    if (l.deltaKcal === 0) return 'Maintenance';
    return `${formatPlain(Math.abs(l.deltaKcal))} ${l.deltaKcal < 0 ? 'below' : 'above'} maintenance`;
  }

  /** "Lose about 0.45 kg a week · 1.9 kg a month". */
  protected change(l: CalorieLevel): string {
    if (l.deltaKcal === 0) return 'Keeps your weight';
    const verb = l.deltaKcal < 0 ? 'Lose' : 'Gain';
    return `${verb} about ${formatPlain(Math.abs(l.kgPerWeek), 2)} kg a week · ${formatPlain(Math.abs(l.kgPerMonth), 1)} kg a month`;
  }

  protected reset(): void {
    this.sex.set(DEFAULTS.sex);
    this.age.set(DEFAULTS.age);
    this.cm.set(DEFAULTS.cm);
    this.kg.set(DEFAULTS.kg);
    this.activityId.set(DEFAULTS.activityId);
    this.goal.set(DEFAULTS.goal);
    this.paceId.set(DEFAULTS.paceId);
  }
}
