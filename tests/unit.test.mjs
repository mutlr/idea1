import test from 'node:test';
import assert from 'node:assert/strict';
import { SAMPLES } from '../docs/src/data/samples.js';
import { CATALOGUE, CATEGORIES, matchIngredient } from '../docs/src/data/ingredients.js';
import { searchRecipes, emptyFilters, parseQuery } from '../docs/src/lib/search.js';
import { display, convertTemperatures } from '../docs/src/lib/units.js';
import { parseIngredientLine as line, parseRecipeText, parseNumber } from '../docs/src/lib/parse.js';
import { addItem, addRecipe, toggle, editItem } from '../docs/src/lib/shopping.js';
import { suggestDiets, ingredient, estimateNutrition } from '../docs/src/lib/recipe.js';
import { checkLink, importFromLink, importFromCaption } from '../docs/src/importer.js';
import en from '../docs/src/i18n/en.js';

const find = (q, f = {}, sort) => searchRecipes(SAMPLES, q, { ...emptyFilters(), ...f }, sort).results;
const titles = (r) => r.map((x) => x.title);

test('catalogue is consistent', () => {
  assert.equal(new Set(CATALOGUE.map((c) => c.id)).size, CATALOGUE.length);
  for (const c of CATALOGUE) { assert.ok(CATEGORIES.includes(c.category)); assert.ok(c.nameFi); assert.equal(matchIngredient(c.name)?.id, c.id); assert.equal(matchIngredient(c.nameFi)?.id, c.id); }
  for (const c of CATEGORIES) assert.ok(en[`cat.${c}`]);
});
test('12 samples, 3+ creators, every ingredient complete and counted', () => {
  assert.equal(SAMPLES.length, 12);
  assert.ok(new Set(SAMPLES.map((s) => s.creator.name)).size >= 3);
  for (const s of SAMPLES) { assert.equal(s.nutrition.counted, s.nutrition.total, s.title); for (const i of s.ingredients) assert.ok(i.catalogueId && i.name && i.nameFi && i.unit && i.category && i.amount > 0); }
});
test('every filter value splits the samples', () => {
  for (const v of [20, 30, 40, 50]) { const n = find('', { minProtein: v }).length; assert.ok(n > 0 && n < 12, `protein ${v}: ${n}`); }
  assert.deepEqual([20, 30, 40, 50].map((v) => find('', { minProtein: v }).length), [11, 10, 7, 3]);
  for (const v of [300, 400, 500, 600]) { const n = find('', { maxCalories: v }).length; assert.ok(n > 0 && n < 12, `kcal ${v}: ${n}`); }
  for (const v of [10, 20, 30, 45]) { const n = find('', { maxTime: v }).length; assert.ok(n > 0 && n < 12, `time ${v}: ${n}`); }
  for (const m of ['breakfast', 'lunch', 'dinner', 'snack', 'dessert']) assert.ok(find('', { meals: [m] }).length);
  for (const d of ['vegetarian', 'vegan', 'pescatarian', 'gluten-free', 'lactose-free', 'dairy-free']) { const n = find('', { diets: [d] }).length; assert.ok(n > 0 && n < 12, d); }
  assert.equal(find('', { ingredients: ['tofu'] }).length, 1);
  assert.equal(find('', { ingredients: ['kananmuna'] }).length, 3);
});
test('sorting', () => {
  const asc = (a) => a.every((v, i) => !i || a[i - 1] <= v);
  assert.ok(asc(find('', {}, 'protein').map((r) => -r.nutrition.protein)));
  assert.ok(asc(find('', {}, 'calories').map((r) => r.nutrition.calories)));
  assert.ok(asc(find('', {}, 'time').map((r) => r.timeMinutes)));
});
test('plain-English search', () => {
  const bf = find('high protein breakfast under 500 calories');
  assert.deepEqual(titles(bf).sort(), ['Bilberry quark bowl with rye crunch', 'Loaded rye toast with egg and smoked salmon']);
  const keys = (q) => Object.fromEntries(parseQuery(q).constraints.map((c) => [c.key, c.value]));
  assert.deepEqual(keys('vegan dinner with at least 30g protein in under 40 minutes'), { diet: 'vegan', meal: 'dinner', minProtein: 30, maxTime: 40 });
  assert.deepEqual(keys('between 300 and 500 kcal'), { minCalories: 300, maxCalories: 500 });
  assert.deepEqual(keys('500 calories or less'), { maxCalories: 500 });
  assert.deepEqual(keys('30-minute meals'), { maxTime: 30 });
  assert.deepEqual(keys('low carb lunch'), { maxCarbs: 30, meal: 'lunch' });
  assert.deepEqual(keys('lunch without fish'), { meal: 'lunch', exclude: 'fish' });
  assert.deepEqual(keys('over 40 g protein under 400 calories'), { minProtein: 40, maxCalories: 400 });
  assert.equal(find('Show me recipes under 500 calories').length, find('', { maxCalories: 500 }).length);
  assert.deepEqual(titles(find('quick and easy vegetarian dinners')), ['Pantry soy mince bolognese']);
  assert.ok(find('fish').length >= 3 && !titles(find('lunch without fish')).some((x) => /tuna|salmon/.test(x)));
  assert.ok(find('vegetarian dinners').length >= 2);
  assert.deepEqual(titles(find('something with salmon')), titles(find('lohi')).concat(titles(find('salmon')).filter((x) => !titles(find('lohi')).includes(x))));
  assert.equal(find('harbour hanna').length, 2);
  assert.equal(find('chicken').length, 2);
  assert.ok(!titles(find('dinner without chicken')).some((x) => /chicken/i.test(x)));
  assert.ok(find('no meat').every((r) => r.diets.includes('vegetarian')));
  assert.equal(find('finnish dinner').length, 2);
  assert.equal(find('zzzz').length, 0);
});
test('units', () => {
  const d = (...a) => { const x = display(...a); return `${x.amount} ${x.unit}`; };
  assert.equal(d(400, 'g'), '400 g'); assert.equal(d(1500, 'g'), '1.5 kg');
  assert.equal(d(453.6, 'g', 'us'), '1 lb'); assert.equal(d(100, 'g', 'us'), '3½ oz');
  assert.equal(d(1, 'cup'), '2.4 dl'); assert.equal(d(2.4, 'dl', 'us'), '1 cup');
  assert.equal(d(0.5, 'tsp'), '½ tsp'); assert.equal(d(3, 'tsp'), '1 tbsp'); assert.equal(d(8, 'dl'), '8 dl');
  assert.equal(d(0.5, 'pcs'), '½ pcs'); assert.equal(d(2.5, 'pcs', 'metric', { roundUp: true }), '3 pcs');
  assert.equal(convertTemperatures('Bake at 200 °C for 20 min', 'us'), 'Bake at 390 °F for 20 min');
  assert.equal(convertTemperatures('Bake at 400°F', 'metric'), 'Bake at 205 °C');
});
test('ingredient lines', () => {
  const q = (s) => { const { amount, unit, name, note, catalogueId } = line(s); return [amount && +amount.toFixed(2), unit, name, note, catalogueId]; };
  assert.deepEqual(q('- 500g chicken breast, diced'), [500, 'g', 'chicken breast', 'diced', 'chicken-breast']);
  assert.deepEqual(q('1 (400 g) can chickpeas'), [400, 'g', 'chickpeas', '', 'chickpeas']);
  assert.deepEqual(q('2 cans (230 g) chickpeas'), [460, 'g', 'chickpeas', '', 'chickpeas']);
  assert.deepEqual(q('1 1/2 cups milk'), [1.5, 'cup', 'milk', '', 'milk']);
  assert.deepEqual(q('1½ dl maito'), [1.5, 'dl', 'maito', '', 'milk']);
  assert.deepEqual(q('1,5 rkl rypsiöljy'), [1.5, 'tbsp', 'rypsiöljy', '', 'rapeseed-oil']);
  assert.deepEqual(q('2-3 garlic cloves'), [3, 'clove', 'garlic', '', 'garlic']);
  assert.deepEqual(q('Salt to taste'), [null, 'pcs', 'Salt', 'to taste', 'salt']);
  assert.deepEqual(q('2 eggs'), [2, 'pcs', 'eggs', '', 'egg']);
  assert.deepEqual(q('3 large tomatoes'), [3, 'pcs', 'large tomatoes', '', 'tomato']);
  assert.equal(line('2 tbsp peanut butter').catalogueId, null);
  assert.equal(line('1 dl gluten free oats').catalogueId, null);
  assert.equal(line('200 g cream cheese').catalogueId, null);
  assert.equal(line('1 l chicken stock').catalogueId, null);
  assert.equal(line('2 dl coconut milk').catalogueId, 'coconut-milk');
  assert.equal(parseNumber('abc'), null); assert.equal(parseNumber('1/0'), null);
});
test('diets are never guessed when an ingredient is unknown', () => {
  assert.equal(suggestDiets([ingredient({ name: 'tofu' }), ingredient({ name: 'mystery sauce' })]), null);
  assert.ok(!suggestDiets([ingredient({ name: 'rye bread' })]).includes('gluten-free'));
});
test('caption with headings', () => {
  const r = importFromCaption(`🔥 Creamy tuna pasta 🔥 #highprotein
@cookwithsamplename

Serves 2 | 20 minutes
480 kcal | 42g protein | 50g carbs | 9g fat

INGREDIENTS:
• 160 g pasta
• 2 cans tuna
• 1 dl cooking cream
• 1 onion
• salt to taste

Method
1️⃣ Boil the pasta.
2️⃣ Fry the onion, then add tuna and cream.
Mix and serve.
#pasta #dinner`, 'https://www.tiktok.com/@x/video/123');
  assert.equal(r.title, 'Creamy tuna pasta 🔥');
  assert.equal(r.servings, 2); assert.equal(r.timeMinutes, 20); assert.equal(r.ingredients.length, 5); assert.equal(r.steps.length, 3);
  assert.deepEqual([r.nutrition.calories, r.nutrition.protein, r.nutrition.carbs, r.nutrition.fat, r.nutrition.estimated], [480, 42, 50, 9, false]);
  assert.equal(r.creator.name, '@cookwithsamplename'); assert.equal(r.source.platform, 'tiktok'); assert.deepEqual(r.mealTypes, ['dinner']);
});
test('caption without headings, and inline caption', () => {
  const r = parseRecipeText('Easy egg bowl\n2 eggs\n100 g cottage cheese\n1 slice rye bread\n1. Boil the eggs.\n2. Serve on toast.');
  assert.equal(r.title, 'Easy egg bowl'); assert.equal(r.ingredients.length, 3); assert.equal(r.steps.length, 2);
  const s = parseRecipeText('Salmon rice\nIngredients: 200g salmon fillet, 1 dl rice, 1/2 cucumber\nMethod: Cook the rice. Fry the salmon. Serve.');
  assert.equal(s.ingredients.length, 3); assert.equal(s.steps.length, 3);
  assert.equal(parseRecipeText('hello there').ingredients.length, 0);
});
test('links', async () => {
  for (const [u, p] of [['https://www.tiktok.com/@a/video/12', 'tiktok'], ['https://vm.tiktok.com/ZM1/', 'tiktok'], ['Look! https://www.instagram.com/reel/Ab_1/?x=1', 'instagram'], ['https://youtube.com/shorts/abc-1', 'youtube'], ['https://youtu.be/abc', 'youtube'], ['https://www.example.com/recipes/pie', 'website'], ['example.com/pie', 'website']]) assert.equal(checkLink(u).platform, p, u);
  for (const [u, r] of [['', 'empty'], ['hello world', 'notLink'], ['javascript:alert(1)', 'notLink'], ['https://www.tiktok.com/@a', 'notVideo'], ['https://instagram.com/someone', 'notVideo']]) assert.equal(checkLink(u).reason, r, u);
  assert.equal(checkLink('https://nottiktok.com/x').platform, 'website');
  for (const u of ['https://www.tiktok.com/@a/video/12', 'https://www.instagram.com/reel/Ab', 'https://youtube.com/shorts/abc', 'https://www.example.com/pie']) {
    const d = await importFromLink(u, { delay: 0 });
    assert.ok(d.source.demo && d.source.url === u && d.title && d.creator.name.startsWith('Demo') && d.ingredients.length > 5 && d.steps.length >= 5 && d.servings && d.timeMinutes);
    assert.equal(d.nutrition.counted, d.nutrition.total, d.title); assert.ok(d.nutrition.calories > 300 && d.nutrition.calories < 900, `${d.title} ${d.nutrition.calories}`);
  }
});
test('shopping list', () => {
  const add = (l, s) => addItem(l, line(s));
  let l = ['200 g quark', '0.3 kg quark', '1 onion', '110 g onion', 'salt', '1 tsp salt'].reduce(add, []);
  assert.deepEqual(l.map((i) => [i.name, +i.amount.toFixed(2), i.unit]), [['quark', 500, 'g'], ['onion', 2, 'pcs'], ['salt', 1, 'tsp']]);
  l = add(add(l, '1 pack napkins'), '2 packs Napkins'); assert.equal(l.at(-1).amount, 3);
  l = add(l, '3 tbsp peanut butter'); l = add(l, '1 jar peanut butter'); assert.equal(l.length >= 5, true);
  const id = l[0].id; l = toggle(l, id); l = add(l, '100 g quark');
  assert.equal(l.filter((i) => i.name === 'quark').length, 2); l = toggle(l, id);
  assert.equal(l.filter((i) => i.name === 'quark').length, 1); assert.equal(l.find((i) => i.name === 'quark').amount, 600);
  const s = SAMPLES.find((x) => x.id === 'sample-lentil-tofu-curry'); const r = addRecipe([], s, 8);
  assert.ok(!r.some((i) => i.catalogueId === 'water')); assert.equal(r.find((i) => i.catalogueId === 'tofu').amount, 1080);
  const twice = addRecipe(addRecipe([], s, 4), SAMPLES.find((x) => x.id === 'sample-soy-bolognese'), 3);
  assert.equal(new Set(twice.map((i) => i.catalogueId)).size, twice.length);
  const e = editItem(r, r[0].id, { name: 'milk', amount: 1, unit: 'l' }); assert.equal(e[0].catalogueId, 'milk'); assert.equal(e.length, r.length);
});
test('nutrition estimate reports what it could not count', () => {
  const e = estimateNutrition([line('200 g chicken breast'), line('1 dl mystery sauce')], 2);
  assert.deepEqual([e.calories, e.protein, e.counted, e.total], [106, 23, 1, 2]);
});
