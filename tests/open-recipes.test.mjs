/** The real recipes that come with the app: complete, traceable, and close to the nutrition their source published. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { OPEN_RECIPES, PUBLISHED } from '../src/data/open-recipes.js';
import { SAMPLES } from '../src/data/samples.js';
import { CUISINES, MEAL_TYPES, isBuiltIn } from '../src/lib/recipe.js';

test('every recipe is complete, counted and leads to its source', () => {
  assert.equal(new Set([...OPEN_RECIPES, ...SAMPLES].flatMap((r) => [r.id, r.title])).size, 2 * (OPEN_RECIPES.length + SAMPLES.length));
  assert.equal(new Set(OPEN_RECIPES.map((r) => r.source.url)).size, OPEN_RECIPES.length);
  for (const r of OPEN_RECIPES) {
    assert.ok(isBuiltIn(r)); assert.match(r.source.url, /^https:\/\/www\.nhlbi\.nih\.gov\/.+\/[a-z0-9-]+$/); assert.match(r.creator.name, /NHLBI/);
    assert.ok(CUISINES.includes(r.cuisine) && r.mealTypes.length && r.mealTypes.every((m) => MEAL_TYPES.includes(m)), r.title);
    assert.ok(r.steps.length >= 2 && r.timeMinutes > 0 && r.servings > 0, r.title);
    assert.equal(r.nutrition.counted, r.nutrition.total, r.title);
    for (const i of r.ingredients) assert.ok(i.catalogueId && i.amount > 0, `${r.title}: ${i.name}`);
  }
});
test('nutrition is close to what the source published, so no amount was converted wrongly', () => {
  assert.ok(PUBLISHED.size >= 20);
  for (const r of OPEN_RECIPES.filter((x) => PUBLISHED.has(x.id))) {
    const [kcal, protein] = PUBLISHED.get(r.id), n = r.nutrition;
    assert.ok(Math.abs(n.calories - kcal) <= Math.max(35, kcal * 0.36), `${r.title}: ${n.calories} kcal, published ${kcal}`);
    if (protein) assert.ok(Math.abs(n.protein - protein) <= 7, `${r.title}: ${n.protein} g protein, published ${protein}`);
  }
});
test('meat and fish recipes say how to tell that the food is safe', () => {
  for (const r of OPEN_RECIPES) {
    const raw = r.ingredients.find((i) => ['meat', 'fish'].includes(i.category) && !/cooked/.test(i.note));
    if (raw) assert.match(r.steps.join(' '), /at least \d\d °C|cooked through|flakes easily|no pink|very tender/, r.title);
  }
});
test('lunches and dinners are whole meals', () => {
  for (const r of OPEN_RECIPES.filter((x) => x.mealTypes.some((m) => m === 'dinner' || m === 'lunch'))) assert.ok(r.nutrition.calories >= 130 && r.nutrition.protein >= 5, `${r.title}: ${r.nutrition.calories} kcal`);
});
