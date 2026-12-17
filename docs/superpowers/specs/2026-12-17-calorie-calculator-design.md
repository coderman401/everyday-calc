# Calorie calculator: design

## Intent
Visitors who know their BMR/maintenance want a concrete daily calorie target for losing, keeping or gaining weight, and a feel for how fast each calorie level would change their weight.

## Goals
- New page `/calculators/calorie`, "Calorie Calculator", in the Health menu.
- Inputs as BMR (sex, age, height, weight) plus activity level (the five BMR levels) and goal: Lose / Maintain / Gain.
- Lose and Gain show a pace choice: slow 0.25, steady 0.5, faster 0.75, fast 1 kg a week.
- Headline: daily calories for the chosen goal and pace. Also show BMR and maintenance calories.
- A list of calorie levels in 250 kcal steps below and above maintenance, each with the weight change per week and per month.
- A safety warning whenever a target or list row is under 1,200 kcal (women) or 1,500 kcal (men), plus a "not medical advice" note.
- "How it's calculated" explainer: formula, activity table, the 7,700 kcal per kg rule, the visitor's numbers step by step, common questions.
- Same look, components and conventions as the other calculators.

## Non-goals
Macros, meal plans, goal dates, body-fat based equations.

## Anti-goals
Suggesting an unsafe intake without a clear warning; sending anything the visitor typed to analytics.

## Constraints
- Reuse the BMR engine (`calculateBmr`, `ACTIVITY`) rather than copying it.
- Health calculator: `trackCalculation` sends no entered values.
- Prerendered like other calculators; registry drives menu, sitemap, llms.txt.

## Approaches
1. New calculator reusing the BMR engine (chosen): smallest, consistent, BMR page unchanged.
2. Extend the BMR page with a goal: muddles two purposes, changes an existing page.
3. Separate engine duplicating BMR maths: drifts over time.

## Calls made (mine)
- Kilogram rule: 7,700 kcal per kg. Weekly change = daily gap x 7 / 7,700.
- Pace steps and 250 kcal list steps as above. Floors 1,200 / 1,500 kcal.
- Slug `calorie`, short name "Calories", icon `restaurant`, category `health`.
