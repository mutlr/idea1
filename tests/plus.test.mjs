/** The logic and the server side of the AI tools: meal plan, smart import, ingredient swaps. The AI is a stand-in. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { SAMPLES } from '../src/data/samples.js';
import { UNITS } from '../src/lib/units.js';
import { CUISINES, estimateNutrition, makeRecipe } from '../src/lib/recipe.js';
import { takeBack } from '../src/lib/shopping.js';
import { balance, buildPlan, changeMeal, choices, dayAt, dayKey, dayTotals, planToList, removeMeal, unlisted } from '../src/lib/plan.js';
import { applySwaps, recipeFromAi } from '../src/lib/ai-recipe.js';
import { handle } from '../supabase/functions/ai-cook/handler.js';

const find = (id) => SAMPLES.find((r) => r.id === id);
const REQUEST = { start: '2026-12-29', days: 7, meals: ['breakfast', 'lunch', 'dinner'], goal: { kcal: 2000, protein: 130 }, people: 2, diets: [] };

test('a plan is complete and near its goals, even when the AI answers nothing', () => {
  const p = buildPlan([], SAMPLES, REQUEST);
  assert.equal(p.days.length, 7);
  for (const d of p.days) {
    assert.deepEqual(d.map((m) => m.meal), REQUEST.meals); assert.equal(new Set(d.map((m) => m.recipeId)).size, 3);
    const s = dayTotals(d, find); assert.ok(Math.abs(s.kcal - 2000) < 300, `${s.kcal}`); assert.ok(s.protein > 110);
  }
});
test('the AI’s picks are kept, except ones that break the diet', () => {
  const p = buildPlan([{ day: 1, meal: 'dinner', id: 'sample-soy-bolognese' }, { day: 2, meal: 'dinner', id: 'sample-dill-salmon' }, { day: 3, meal: 'dinner', id: 'gone' }], SAMPLES, { ...REQUEST, diets: ['vegan'] });
  assert.equal(p.days[0].find((m) => m.meal === 'dinner').recipeId, 'sample-soy-bolognese');
  assert.ok(p.days.flat().every((m) => find(m.recipeId).diets.includes('vegan')));
  assert.ok(choices(SAMPLES, 'dinner', { diets: ['vegan'] }).length > 0);
});
test('portions, changes and unknown nutrition', () => {
  const blank = makeRecipe({ id: 'blank', title: 'Blank' }), look = (id) => (id === 'blank' ? blank : find(id));
  const day = balance([{ id: 'a', meal: 'lunch', recipeId: 'blank' }, { id: 'b', meal: 'dinner', recipeId: 'sample-dill-salmon' }], look, { kcal: 1200, protein: null });
  assert.equal(day[0].portions, 1); assert.ok(day[1].portions > 1); assert.equal(dayTotals(day, look).unknown, 1);
  assert.deepEqual(balance(day, look, { kcal: null, protein: null }).map((m) => m.portions), [1, 1]);
  const p = { ...buildPlan([], SAMPLES, REQUEST), listed: true }, id = p.days[0][2].id;
  const c = changeMeal(p, 0, id, find('sample-dill-salmon'), find); assert.equal(c.days[0][2].recipeId, 'sample-dill-salmon'); assert.equal(Object.keys(unlisted(p).more).length, 0); assert.ok(unlisted(c).more['sample-dill-salmon'] > 0); assert.equal(removeMeal(p, 0, id).days[0].length, 2);
});
test('the shopping list gets portions times people, once per food', () => {
  const plan = { people: 2, days: [[{ recipeId: 'sample-dill-salmon', portions: 1.5, title: 'S' }], [{ recipeId: 'sample-dill-salmon', portions: 0.5, title: 'S' }, { recipeId: 'gone', portions: 1, title: 'Gone' }]] };
  const { list, missing } = planToList([], plan, find); // 4 servings of a recipe for 2
  assert.equal(list.find((i) => i.catalogueId === 'salmon').amount, 700); assert.deepEqual(missing, ['Gone']); assert.equal(new Set(list.map((i) => i.catalogueId)).size, list.length);
});
test('days follow the calendar, over a new year and a clock change', () => {
  assert.equal(dayKey(dayAt('2026-12-29', 6)), '2027-01-04'); assert.equal(dayKey(dayAt('2027-03-27', 2)), '2027-03-29');
});
const read = { title: 'Peanut noodles', creator: '@cook', servings: 2, minutes: 15, cuisine: 'thai', meals: ['dinner'], kcal: null, protein_g: null, carbs_g: null, fat_g: null, ingredients: [{ name: 'pollo', food: 'chicken breast', amount: 300, unit: 'g', note: '' }, { name: 'peanut butter', food: 'peanut butter', amount: 2, unit: 'tbsp', note: '' }], steps: ['Fry.'] };
test('a recipe read by AI gets its foods and nutrition from the food list', () => {
  const r = recipeFromAi(read, { url: 'https://a.example/x', platform: 'website' });
  assert.equal(r.ingredients[0].catalogueId, 'chicken-breast'); assert.equal(r.ingredients[0].name, 'pollo'); assert.notEqual(r.ingredients[1].catalogueId, 'butter'); assert.ok(r.nutrition.estimated); assert.ok(r.nutrition.protein >= 34); assert.equal(r.creator.handle, '@cook');
  const s = recipeFromAi({ ...read, kcal: 500, protein_g: 40 }, { creator: 'Known', title: 'Real title' }); assert.deepEqual([s.nutrition.calories, s.nutrition.protein, s.creator.name, s.title], [500, 40, 'Known', 'Real title']);
});
test('swaps: sums, steps, lactose, and foods that aren’t in the list', () => {
  const r = find('sample-bilberry-quark'), one = (n, name, amount, unit) => ({ swaps: [{ n, name, food: name, amount, unit, note: '', reason: 'r' }], steps: [{ n: 0, text: 'New first step' }] });
  const a = applySwaps(r, one(0, 'skyr', 250, 'g'), 'T');
  assert.equal(a.recipe.ingredients[0].catalogueId, 'skyr'); assert.equal(a.recipe.steps[0], 'New first step'); assert.equal(a.recipe.steps[1], r.steps[1]); assert.notEqual(a.recipe.id, r.id); assert.equal(r.ingredients[0].catalogueId, 'quark');
  assert.equal(a.nutrition.protein, estimateNutrition(a.recipe.ingredients, 1).protein); assert.equal(a.lactoseFree, false, 'the milk is still there');
  const b = applySwaps({ ...r, nutrition: { calories: 999, protein: 50, carbs: 1, fat: 1, estimated: false } }, one(1, 'water', 2, 'tbsp'), 'T'); assert.ok(b.nutrition.calories < 999 && b.nutrition.calories > 980, 'keeps the creator’s own figures as the base');
  const c = applySwaps(r, one(0, 'moon dust', 250, 'g'), 'T'); assert.equal(c.nutrition, null); assert.equal(c.lactoseFree, null); assert.deepEqual(c.recipe.diets, []); assert.equal(c.recipe.nutrition.calories, null);
});

const config = { url: 'https://db', publicKey: 'p', secretKey: 's', aiKey: 'k', origin: '*' };
const server = (answer, { verdict = 'ok', signedIn = true, library = [] } = {}) => { const calls = []; return { calls, fetch: async (url, o) => {
  const json = (b, status = 200) => new Response(JSON.stringify(b), { status });
  if (url.endsWith('/auth/v1/user')) return signedIn ? json({ id: 'u' }) : json({}, 401);
  if (url.includes('use_ai_search')) { calls.push('limit'); return json(verdict); }
  if (url.includes('library_recipes')) return json(library);
  calls.push(JSON.parse(o.body)); return json({ candidates: [{ content: { parts: [{ text: typeof answer === 'string' ? answer : JSON.stringify(answer) }] } }] });
} }; };
const post = async (s, body, c = config) => { const res = await handle(new Request('https://f', { method: 'POST', headers: { authorization: 'Bearer x' }, body: JSON.stringify(body) }), c, s.fetch); return [res.status, await res.json()]; };
const soup = { id: 'a', title: 'Soup', diets: ['vegan'], meals: ['dinner'], ingredients: ['leek'] };

test('server: who may ask, and nothing is asked or counted otherwise', async () => {
  const body = { task: 'read', text: '2 eggs' };
  for (const [options, status, error] of [[{ signedIn: false }, 401, 'signin'], [{ verdict: 'plan' }, 403, 'plan'], [{ verdict: 'limit' }, 429, 'limit']]) { const s = server(read, options); assert.deepEqual(await post(s, body), [status, { error }]); assert.ok(!s.calls.some((c) => c.contents)); }
  for (const bad of [{}, { task: 'constructor' }, { task: 'read', text: ' ' }, { task: 'swap', goal: 'toString', recipe: { ingredients: [{ name: 'a' }] } }, { task: 'swap', goal: 'protein', recipe: {} }, { task: 'plan', days: 9, meals: ['lunch'] }, { task: 'plan', days: 7, meals: [] }]) { const s = server({}); assert.deepEqual(await post(s, bad), [400, { error: 'request' }], JSON.stringify(bad)); assert.deepEqual(s.calls, []); }
  assert.deepEqual(await post(server({}), body, { ...config, aiKey: undefined }), [503, { error: 'setup' }]);
  const log = console.error; console.error = () => {}; try { assert.deepEqual(await post(server('not json'), body), [502, { error: 'failed' }]); } finally { console.error = log; }
});
test('server: a plan holds only listed recipes, once per meal, and respects diets', async () => {
  const s = server({ picks: [{ day: 1, meal: 'dinner', n: 0 }, { day: 1, meal: 'dinner', n: 1 }, { day: 9, meal: 'dinner', n: 0 }, { day: 2, meal: 'lunch', n: 0 }, { day: 2, meal: 'dinner', n: 7 }, { day: 3, meal: 'dinner', n: 1 }] }, { library: [{ id: 'L', data: { title: 'Stew', diets: ['vegan'], ingredients: [{ name: 'beans' }] } }, { id: 'M', data: { title: 'Steak', diets: [] } }] });
  const [status, body] = await post(s, { task: 'plan', days: 7, weekday: 6, meals: ['dinner'], kcal: 2000, protein_g: 100, diets: ['vegan'], wishes: 'x', recipes: [soup, { ...soup, id: 'b', title: 'Ham', diets: [] }] });
  assert.equal(status, 200); assert.deepEqual(body.picks, [{ day: 1, meal: 'dinner', id: 'a' }, { day: 3, meal: 'dinner', id: 'lib-L' }]);
  const input = s.calls.find((c) => c.contents).contents[0].parts[0].text; assert.ok(!/Ham|Steak/.test(input)); assert.match(input, /"1: Saturday","2: Sunday"/);
});
test('server: odd AI answers are cleaned', async () => {
  const [, { recipe }] = await post(server({ ...read, servings: 900, cuisine: 'martian', meals: ['dinner', 'midnight'], kcal: -5, ingredients: [{ name: ' egg ', food: 'egg', amount: -1, unit: 'bucket', note: null }, { name: '' }, null], steps: ['A', '', 4] }), { task: 'read', text: 'x' });
  assert.deepEqual([recipe.servings, recipe.cuisine, recipe.meals, recipe.kcal, recipe.ingredients, recipe.steps], [null, 'other', ['dinner'], null, [{ name: 'egg', food: 'egg', amount: null, unit: 'pcs', note: '' }], ['A']]);
  assert.deepEqual((await post(server({ ingredients: [], steps: [] }), { task: 'read', text: 'hello' }))[1], { recipe: null });
  const swap = { name: 'tofu', food: 'tofu', amount: 200, unit: 'g', note: '', reason: 'r' }, recipe2 = { title: 'T', servings: 2, ingredients: [{ name: 'beef', amount: 200, unit: 'g' }, { name: 'rice', amount: 1, unit: 'dl' }], steps: ['Fry.'] };
  const [, out] = await post(server({ swaps: [{ n: 0, ...swap }, { n: 0, ...swap }, { n: 5, ...swap }, { n: 1, ...swap, name: 'rice', amount: 1, unit: 'dl' }], steps: [{ n: 0, text: 'Fry the tofu.' }, { n: 3, text: 'no' }] }), { task: 'swap', goal: 'protein', recipe: recipe2 });
  assert.deepEqual(out.swaps.map((x) => [x.n, x.name]), [[0, 'tofu']]); assert.deepEqual(out.steps, [{ n: 0, text: 'Fry the tofu.' }]);
});
test('server and app agree on units and cuisines', async () => {
  const s = server(read); await post(s, { task: 'read', text: 'x' }); const { properties } = s.calls.find((c) => c.contents).generationConfig.responseFormat.text.schema;
  assert.deepEqual(properties.ingredients.items.properties.unit.enum, Object.keys(UNITS)); assert.deepEqual(properties.cuisine.enum, CUISINES);
});

test('a changed plan puts only what changed on the list, and undo keeps what others did meanwhile', () => {
  const p = buildPlan([], SAMPLES, REQUEST), first = planToList([], p, find), on = { ...p, listed: first.listed };
  assert.deepEqual(planToList(first.list, on, find).list, first.list);
  const c = changeMeal(on, 0, on.days[0][2].id, find('sample-dill-salmon'), find), second = planToList(first.list, c, find);
  const ids = second.list.filter((i) => !first.list.includes(i)).flatMap((i) => i.recipes);
  assert.ok(ids.includes('Oven salmon with dill potatoes')); assert.equal(unlisted({ ...c, listed: second.listed }).extra, true);
  const milk = { id: 'm', name: 'milk', amount: 1, unit: 'l', checked: false, recipes: [] };
  const ticked = second.list.map((i, n) => (n === 0 ? { ...i, checked: !i.checked } : i));
  const back = takeBack([...ticked, milk], first.list, second.list);
  assert.ok(back.includes(milk)); assert.equal(back[0].checked, true); assert.deepEqual(back.slice(1, -1), first.list.slice(1));
});
