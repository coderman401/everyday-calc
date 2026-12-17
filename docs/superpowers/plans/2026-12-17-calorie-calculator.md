# Calorie Calculator Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a "Calorie Calculator" page (`/calculators/calorie`, Health menu) that turns BMR, activity level and a lose/maintain/gain goal into a daily calorie target, plus a list of calorie levels with the weight each would lose or gain, a safety warning, and a "How it's calculated" explainer.

**Architecture:** A pure engine (`calorie.engine.ts`) that reuses `calculateBmr` and `ACTIVITY` from the BMR engine; an explainer builder; a standalone signals component built on the shared `CalcShell`, `NumberField` and `Explainer` like `BmrCalculator`; then registry, route, home-tile example, docs and generated SEO files.

**Tech Stack:** Angular 22 standalone components, signals, zoneless, Angular Material 3, Vitest via `ng test`.

**Spec:** `docs/superpowers/specs/2026-12-17-calorie-calculator-design.md`

## Global Constraints

- Slug `calorie`, title "Calorie Calculator", short name "Calories", icon `restaurant`, category `health`.
- One kilogram of body weight = 7,700 kcal (`KCAL_PER_KG = 7700`). Weekly change = daily gap × 7 ÷ 7,700. Monthly change = daily gap × 30 ÷ 7,700.
- Paces: slow 0.25, steady 0.5, faster 0.75, fast 1 kg a week. Daily gap for a pace = `Math.round(kgPerWeek × 7700 / 7)` (275, 550, 825, 1100).
- List: maintenance ± k × 250 kcal for k = −4…+4 (9 rows), ascending by kcal, rows with kcal ≤ 0 dropped.
- Safety floors: 1,200 kcal (female), 1,500 kcal (male). Anything below the floor is flagged, and the target shows a warning when it is below the floor and the goal is not "maintain". A "not medical advice" note always shows.
- Reuse `calculateBmr`, `ACTIVITY`, `Sex` from `src/app/calculators/bmr/bmr.engine.ts`; do not copy them.
- Health calculator: `trackCalculation('calorie', …)` watches the inputs and sends no values (empty params).
- Same look and components as the BMR page: `app-calc-shell`, `app-number-field`, `mat-button-toggle-group.seg`, `mat-form-field.select` with `mat-select`, `.rows`/`.row` results, `.safe` closing note, `app-explainer`.
- Input ranges as BMR: age 15–100, height 100–230 cm, weight 20–250 kg (step 0.5).
- Page metadata: `metaTitle` ≤ 60 chars, `metaDescription` 71–165 chars, both unique among all pages.
- Commit messages end with:
  `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>` and `Claude-Session: https://claude.ai/code/session_01Xy6D8hehuA4NxXoc9SuGMb`.

## Review Focus

- A small or low-activity person whose maintenance is already near the floor: the target row/headline warns, never silently clamps (Task 1 and Task 3 tests).
- Goal "maintain": no pace is applied, target equals maintenance, no floor warning on the headline (Task 1 test).
- Goal "gain": target is above maintenance and the weekly change is positive (Task 1 test).
- Smallest allowed inputs (female, 100 yrs, 100 cm, 20 kg) give a negative raw BMR: no list row may show zero or negative calories (Task 1 test).
- Switching goal lose → maintain → gain keeps the chosen pace and hides the pace field only for "maintain" (Task 3 test).

---

### Task 1: Calorie engine

**Files:**
- Create: `src/app/calculators/calorie/calorie.engine.ts`
- Test: `src/app/calculators/calorie/calorie.engine.spec.ts`

**Interfaces:**
- Consumes: `calculateBmr(sex, age, heightCm, weightKg)` (returns `{ bmr, maintenance: (Activity & { kcal })[] }`), `ACTIVITY`, `Activity`, `Sex` from `../bmr/bmr.engine`.
- Produces (all exported):
  - `const KCAL_PER_KG = 7700`, `const LIST_STEP = 250`
  - `type Goal = 'lose' | 'maintain' | 'gain'`
  - `interface Pace { id: string; label: string; kgPerWeek: number }` and `const PACES: readonly Pace[]` (ids `slow`, `steady`, `faster`, `fast`)
  - `const MIN_KCAL: Record<Sex, number>` = `{ female: 1200, male: 1500 }`
  - `interface CalorieInput { sex: Sex; age: number; heightCm: number; weightKg: number; activityId: string; goal: Goal; paceId: string }`
  - `interface CalorieLevel { kcal: number; deltaKcal: number; kgPerWeek: number; kgPerMonth: number; belowFloor: boolean }` (`deltaKcal` signed vs maintenance; `kgPerWeek` signed, rounded to 2 decimals; `kgPerMonth` signed, rounded to 1 decimal)
  - `interface CalorieResult { bmr: number; maintenance: number; activity: Activity; target: number; deltaKcal: number; kgPerWeek: number; belowFloor: boolean; floor: number; levels: CalorieLevel[] }`
  - `function weeklyChangeKg(deltaKcal: number): number` (unrounded `deltaKcal * 7 / KCAL_PER_KG`)
  - `function calculateCalories(i: CalorieInput): CalorieResult`

- [ ] **Step 1: Write the failing tests** in `calorie.engine.spec.ts`, describe `calorie engine`:
  - `it('lose steady for a moderately active man')`: `calculateCalories({ sex:'male', age:30, heightCm:175, weightKg:70, activityId:'moderate', goal:'lose', paceId:'steady' })` → `bmr` 1649, `maintenance` 2556, `target` 2006, `deltaKcal` −550, `kgPerWeek` −0.5, `belowFloor` false, `floor` 1500.
  - `it('gain faster adds the daily gap')`: same person, `goal:'gain'`, `paceId:'faster'` → `target` 3381, `deltaKcal` 825, `kgPerWeek` 0.75.
  - `it('maintain ignores the pace')`: `goal:'maintain'`, `paceId:'fast'` → `target` 2556, `deltaKcal` 0, `kgPerWeek` 0, `belowFloor` false.
  - `it('lists nine levels from 1000 below to 1000 above maintenance')`: `levels.map(l => l.kcal)` equals `[1556,1806,2056,2306,2556,2806,3056,3306,3556]`; level 1556 has `deltaKcal` −1000, `kgPerWeek` −0.91, `kgPerMonth` −3.9; level 2806 has `kgPerWeek` 0.23, `kgPerMonth` 1.0.
  - `it('flags a target and rows below the floor')` (Review Focus 1): female, 25, 165 cm, 60 kg, `sedentary`, `lose`, `fast` → `maintenance` 1614, `target` 514, `belowFloor` true, `floor` 1200; `levels` rows with kcal 614, 864, 1114 have `belowFloor` true and 1364 has false.
  - `it('does not flag the target when the goal is maintain')`: female, 40 yrs, 140 cm, 40 kg, `sedentary`, `maintain` (BMR 914, maintenance 1097) → `belowFloor` false while the maintenance row in `levels` has `belowFloor` true.
  - `it('never lists zero or negative calories')` (Review Focus 4): female, 100, 100 cm, 20 kg, `sedentary`, `lose`, `steady` → every `levels[i].kcal` > 0 and `levels.length` < 9.
  - `it('unknown activity or pace ids fall back to the first activity and the steady pace')`.

- [ ] **Step 2: Run to verify failure**

Run: `npx ng test --watch=false 2>&1 | tail -20`
Expected: FAIL, cannot resolve `./calorie.engine`.

- [ ] **Step 3: Implement `calorie.engine.ts`** with the signatures above. Maintenance is the `kcal` of the matching entry in `calculateBmr(...).maintenance`. Target = maintenance + sign × `Math.round(pace.kgPerWeek * KCAL_PER_KG / 7)` (sign −1 lose, 0 maintain, +1 gain). Target `kgPerWeek` is the signed pace (0 for maintain). Row `belowFloor` is `kcal < floor`; result `belowFloor` is `goal !== 'maintain' && target < floor`. Rounding: `Math.round(x * 100) / 100` for weekly, `Math.round(x * 10) / 10` for monthly (monthly uses `deltaKcal * 30 / KCAL_PER_KG`). Beware `-0`: normalise with `+ 0`.

- [ ] **Step 4: Run to verify pass**

Run: `npx ng test --watch=false 2>&1 | tail -8`
Expected: all tests pass.

- [ ] **Step 5: Commit**

```bash
git add src/app/calculators/calorie/calorie.engine.ts src/app/calculators/calorie/calorie.engine.spec.ts
git commit -m "Add calorie engine"
```

---

### Task 2: Explainer content

**Files:**
- Create: `src/app/calculators/calorie/calorie.explainer.ts`
- Test: `src/app/calculators/calorie/calorie.explainer.spec.ts`

**Interfaces:**
- Consumes: `CalorieInput`, `CalorieResult`, `PACES`, `KCAL_PER_KG`, `MIN_KCAL` from `./calorie.engine`; `ACTIVITY`, `SEX_OFFSET` from `../bmr/bmr.engine`; `ExplainerContent` from `../../shared/layout/explainer`; `formatPlain` from `../../core/formatting/format`.
- Produces: `function buildCalorieExplainer(i: CalorieInput, r: CalorieResult): ExplainerContent`

- [ ] **Step 1: Write failing tests** (`describe('calorie explainer')`), using the engine on the male moderate lose-steady input from Task 1:
  - `it('has the blocks in order')`: block headings are `['What this calculator does', 'The formulas', 'Your numbers, step by step', 'Activity factors', 'Weight change at each pace', 'Why 7,700 kcal is one kilogram', 'Eating safely', 'Common questions']`.
  - `it('works the target step by step')`: the `steps` block has a step whose value contains `2,006 kcal` and one whose value contains `2,556 kcal`.
  - `it('shows the safety floor for the chosen sex')`: the `list` block "Eating safely" has an item containing `1,500 kcal` for male and `1,200 kcal` for female.
  - `it('for the maintain goal the step list says no change is applied')`: steps contain a step whose value contains `no change`.
  - `it('has at least four questions')`: the `faq` block has ≥ 4 items.

- [ ] **Step 2: Run to verify failure** — `npx ng test --watch=false 2>&1 | tail -20`. Expected: FAIL, module missing.

- [ ] **Step 3: Implement `buildCalorieExplainer`** following `buildBmrExplainer` in `../bmr/bmr.explainer.ts` for tone, UK-style plain English and block types. Blocks in the order from the test. Formula lines: the Mifflin-St Jeor lines, `Maintenance = BMR × activity factor`, `Daily gap = kg per week × 7,700 ÷ 7`, `Target = maintenance − gap (lose) or + gap (gain)`. Steps: BMR, maintenance (factor and activity label), daily gap and the weekly pace, target. Tables: `ACTIVITY` rows (as the BMR page) and `PACES` rows `[label, '<n> kg a week', '<gap> kcal a day']`. Safety list: the sex floor, don't stay under it without medical advice, slow paces are easier to keep, under 18/pregnant/breastfeeding/medical conditions need a professional. FAQs cover: how many calories to lose weight, why 0.5 kg a week is a common pace, why weight loss slows over time, whether the list is exact.

- [ ] **Step 4: Run to verify pass** — expected all tests pass.

- [ ] **Step 5: Commit**

```bash
git add src/app/calculators/calorie/calorie.explainer.ts src/app/calculators/calorie/calorie.explainer.spec.ts
git commit -m "Add calorie explainer"
```

---

### Task 3: Calculator page

**Files:**
- Create: `src/app/calculators/calorie/calorie-calculator.ts`, `calorie-calculator.html`, `calorie-calculator.scss`
- Test: `src/app/calculators/calorie/calorie-calculator.spec.ts`

**Interfaces:**
- Consumes: `calculateCalories`, `PACES`, `Goal`, `MIN_KCAL` from `./calorie.engine`; `buildCalorieExplainer` from `./calorie.explainer`; `ACTIVITY`, `Sex` from `../bmr/bmr.engine`; `CalcShell`, `Explainer`, `NumberField`, `trackCalculation`, `formatPlain` as in `bmr-calculator.ts`; `MatSelectModule`, `MatFormFieldModule`.
- Produces: `class CalorieCalculator` (selector `app-calorie-calculator`, OnPush) with protected signals `sex`, `age`, `cm`, `kg`, `activityId`, `goal`, `paceId`; defaults `{ sex:'male', age:30, cm:175, kg:70, activityId:'light', goal:'lose', paceId:'steady' }`; computed `result`, `explainer`; methods `setSex`, `setGoal`, `reset`.

- [ ] **Step 1: Write failing tests** (render pattern from `age-calculator.spec.ts`: `TestBed.configureTestingModule({ imports: [CalorieCalculator], providers: [provideRouter([])] })`, `fixture.whenStable()`, signals set via `(fixture.componentInstance as any)`):
  - `it('shows the target for the default person as the headline')`: `.hero-fig` text contains the engine's `target` for the defaults, formatted with `formatPlain`, and `kcal a day`.
  - `it('lists nine calorie levels with weight change')` : `.levels .row` count is 9 and the text of one row contains `kg a week`.
  - `it('hides the pace field when the goal is maintain and brings it back for gain')` (Review Focus 5): set `goal` to `maintain` → `.pace` is null; set `gain` → `.pace` exists; set `lose` again and `paceId` is unchanged from before.
  - `it('warns when the target is under the safe minimum')` (Review Focus 1): set `sex` female, `kg` 45, `activityId` `sedentary`, `goal` lose, `paceId` fast → `.warn` exists and its text contains `1,200 kcal`; with `goal` maintain → `.warn` is null.
  - `it('always shows the not-medical-advice note')`: `.safe` exists.
  - `it('reset restores the defaults')`.

- [ ] **Step 2: Run to verify failure** — expected FAIL, module missing.

- [ ] **Step 3: Implement the component.** `calorie-calculator.ts` mirrors `BmrCalculator` (title, tracking `trackCalculation('calorie', () => [all seven signals])` with a comment that nothing entered is sent). `calorie-calculator.html` mirrors `bmr-calculator.html`: same Sex toggle and three `app-number-field`s; then an activity `mat-form-field.select` (`mat-select` over `ACTIVITY`, option text `label — hint`); a Goal `mat-button-toggle-group.seg` (Lose weight / Keep weight / Gain weight); and, inside `@if (goal() !== 'maintain')`, a `div.pace` with a pace `mat-select` (`label · n kg a week`). Results card: label `Eat about` (maintain: `Eat about to keep your weight`), `.hero-fig` target plus `<span class="unit">kcal a day</span>`; rows for BMR, Maintenance and Daily change; `@if (result().belowFloor)` a `p.warn` with an icon: "That is below the {{floor}} kcal a day minimum usually advised for {{women|men}}. Choose a slower pace, or speak to a doctor or dietitian first."; heading `Calories and weight change`; `.rows.levels` with one `.row` per level (label `{{kcal}} kcal` plus muted hint `550 below maintenance` / `Maintenance` with the existing `.here` badge / `250 above maintenance`; value `Lose about 0.45 kg a week · 1.9 kg a month`, `Gain about …`, or `Keeps your weight`); rows below the floor get class `is-low` and the hint `Below the safe minimum`. Closing `p.note.safe`: "An estimate for healthy adults, not medical advice. Real weight change varies. For a diet plan, talk to a doctor or dietitian." SCSS: copy `.unit`/`.hint` from the BMR scss and add `.warn` (uses `var(--c-warn)` for text/icon, `var(--r-sm)` radius, `var(--fill)` background, `var(--s-3)` padding) and `.is-low .row__value` in `var(--c-warn)`.

- [ ] **Step 4: Run to verify pass** — `npx ng test --watch=false 2>&1 | tail -8`; expected all tests pass.

- [ ] **Step 5: Commit**

```bash
git add src/app/calculators/calorie
git commit -m "Add calorie calculator page"
```

---

### Task 4: Wire it into the site

**Files:**
- Modify: `src/app/core/registry/calculators.ts` (new entry after `bmr`: slug `calorie`, title `Calorie Calculator`, short `Calories`, summary `Daily calories to lose, keep or gain weight, and how fast each level changes it.`, metaTitle `Calorie Calculator: Calories to Lose or Gain Weight`, metaDescription `Calorie calculator: daily calories to lose, keep or gain weight from your age, height, weight and activity, with kg lost or gained at each calorie level.`, category `health`, icon `restaurant`, status `live`)
- Modify: `src/app/app.routes.ts` (lazy route `calculators/calorie` → `CalorieCalculator`, next to the `bmr` route)
- Modify: `src/app/shared/ui/examples.ts` (add a `calorie` example)
- Modify: `src/app/pages/privacy/privacy.ts`, `src/app/pages/privacy/privacy.html`, `docs/ARCHITECTURE.md`, `README.md`, `scripts/seo-files.mjs` (add "calories" to the health list text)
- Regenerate: `public/sitemap.xml`, `public/llms.txt` via `npm run seo`

**Interfaces:**
- Consumes: `calculateCalories` from `../../calculators/calorie/calorie.engine`; `Example` shape already used in `examples.ts` (`figure`, `caption`, `visual`).
- Produces: `calorie` key in `examples()`; route and registry entry that existing specs (`routes.spec.ts`, `seo.spec.ts`, `home.spec.ts`) iterate over.

- [ ] **Step 1: Run the existing suite first** — `npx ng test --watch=false 2>&1 | tail -8`. Expected: pass (baseline).

- [ ] **Step 2: Add the registry entry and route.** Run the suite again. Expected: FAIL in `routes.spec.ts`/`home.spec.ts` or the home page (no `calorie` example yet), proving the existing specs cover the new entry.

- [ ] **Step 3: Add the `calorie` example** in `examples()`: engine on a 30-year-old man, 175 cm, 70 kg, `moderate`, lose, steady; `figure` `${formatPlain(target)} kcal`; `caption` `To lose 0.5 kg a week: a 30-year-old man, 175 cm, 70 kg, moderately active`; `visual` a `bar` with parts `{ value: target, color: 'var(--c-principal)' }` and `{ value: -deltaKcal, color: 'var(--c-interest)' }`.

- [ ] **Step 4: Update the docs and privacy copy.** `privacy.ts` line mentioning BMR and `privacy.html` list: add "calorie" beside BMR as sending nothing entered. `ARCHITECTURE.md`: add `calorie` to the "nothing (the event only)" row and the calculators list. `README.md`: "Thirteen calculators" and "Calories" in the Health column. `seo-files.mjs`: add calories to the health and dates sentence. Then run `npm run seo`.

- [ ] **Step 5: Verify everything**

Run: `npx ng test --watch=false 2>&1 | tail -8` — expected all pass.
Run: `npm run build 2>&1 | tail -15` — expected success; `dist/calculators/browser/calculators/calorie/index.html` exists and contains `Calorie Calculator` and `Eat about`.

- [ ] **Step 6: Commit and push**

```bash
git add -A
git commit -m "Add the calorie calculator to the site"
git push -u origin claude/epic-ride-mamixa
```
