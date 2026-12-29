import test from 'node:test';
import assert from 'node:assert/strict';
import { SAMPLES } from '../src/data/samples.js';
import { FOODS } from '../src/data/foods.js';
import { CATALOGUE, CATEGORIES, matchIngredient } from '../src/data/ingredients.js';
import { searchRecipes, emptyFilters, parseQuery } from '../src/lib/search.js';
import { display, convertTemperatures } from '../src/lib/units.js';
import { parseIngredientLine as line, parseIngredientLine, parseRecipeText, parseNumber } from '../src/lib/parse.js';
import { addItem, addRecipe, toggle, editItem, putBack } from '../src/lib/shopping.js';
import { suggestDiets, ingredient, estimateNutrition } from '../src/lib/recipe.js';
import { checkLink, importFromLink, importFromCaption, youtubeId } from '../src/importer.js';
import { addPrice, cheapest, cost, isOld, compareStores, recipeCost } from '../src/lib/prices.js';
import { joinWrapped } from '../src/lib/text-lines.js';
import { fromPage, minutes } from '../src/lib/web-recipe.js';
import { canonical, changes, fingerprint, merge, onePricePerStore, readItem } from '../src/lib/sync.js';
import en from '../src/i18n/en.js';

const find = (q, f = {}, sort) => searchRecipes(SAMPLES, q, { ...emptyFilters(), ...f }, sort).results;
const titles = (r) => r.map((x) => x.title);

test('catalogue is consistent', () => {
  assert.equal(new Set(CATALOGUE.map((c) => c.id)).size, CATALOGUE.length);
  for (const c of CATALOGUE) { assert.ok(CATEGORIES.includes(c.category)); assert.ok(c.nameFi); assert.equal(matchIngredient(c.name)?.id, c.id); assert.equal(matchIngredient(c.nameFi)?.id, c.id); }
  for (const f of FOODS) { assert.ok(en[`food.${f.id}`]); for (const id of f.ids) assert.ok(CATALOGUE.some((c) => c.id === id), id); }
  for (const c of CATEGORIES) assert.ok(en[`cat.${c}`]);
});
test('46 samples, 3+ creators, every ingredient complete and counted', () => {
  assert.equal(SAMPLES.length, 46);
  assert.ok(new Set(SAMPLES.map((s) => s.creator.name)).size >= 3);
  for (const s of SAMPLES) { assert.equal(s.nutrition.counted, s.nutrition.total, s.title); for (const i of s.ingredients) assert.ok(i.catalogueId && i.name && i.nameFi && i.unit && i.category && i.amount > 0); }
});
test('every filter value splits the samples', () => {
  for (const v of [20, 30, 40, 50]) { const n = find('', { minProtein: v }).length; assert.ok(n > 0 && n < SAMPLES.length, `protein ${v}: ${n}`); }
  for (const v of [20, 30, 40, 50]) assert.equal(find('', { minProtein: v }).length, SAMPLES.filter((r) => r.nutrition.protein >= v).length);
  for (const v of [300, 400, 500, 600]) { const n = find('', { maxCalories: v }).length; assert.ok(n > 0 && n < SAMPLES.length, `kcal ${v}: ${n}`); }
  for (const v of [10, 20, 30, 45]) { const n = find('', { maxTime: v }).length; assert.ok(n > 0 && n < SAMPLES.length, `time ${v}: ${n}`); }
  for (const m of ['breakfast', 'lunch', 'dinner', 'snack', 'dessert']) assert.ok(find('', { meals: [m] }).length);
  for (const d of ['vegetarian', 'vegan', 'pescatarian', 'gluten-free', 'lactose-free', 'dairy-free']) { const n = find('', { diets: [d] }).length; assert.ok(n > 0 && n < SAMPLES.length, d); }
  const using = (id) => SAMPLES.filter((r) => r.ingredients.some((i) => i.catalogueId === id)).length;
  assert.equal(find('', { ingredients: ['tofu'] }).length, using('tofu'));
  assert.equal(find('', { ingredients: ['kananmuna'] }).length, using('egg'));
});
test('sorting', () => {
  const asc = (a) => a.every((v, i) => !i || a[i - 1] <= v);
  assert.ok(asc(find('', {}, 'protein').map((r) => -r.nutrition.protein)));
  assert.ok(asc(find('', {}, 'calories').map((r) => r.nutrition.calories)));
  assert.ok(asc(find('', {}, 'time').map((r) => r.timeMinutes)));
});
test('plain-English search', () => {
  const bf = find('high protein breakfast under 500 calories');
  assert.deepEqual(titles(bf).sort(), ['Bilberry quark bowl with rye crunch', 'Fifteen-minute mushroom omelette', 'Loaded rye toast with egg and smoked salmon']);
  const keys = (q) => Object.fromEntries(parseQuery(q).constraints.map((c) => [c.key, c.value]));
  assert.deepEqual(keys('vegan dinner with at least 30g protein in under 40 minutes'), { diet: 'vegan', meal: 'dinner', minProtein: 30, maxTime: 40 });
  assert.deepEqual(keys('between 300 and 500 kcal'), { minCalories: 300, maxCalories: 500 });
  assert.deepEqual(keys('500 calories or less'), { maxCalories: 500 });
  assert.deepEqual(keys('30-minute meals'), { maxTime: 30 });
  assert.deepEqual(keys('low carb lunch'), { maxCarbs: 30, meal: 'lunch' });
  assert.deepEqual(keys('lunch without fish'), { meal: 'lunch', exclude: 'fish' });
  assert.deepEqual(keys('over 40 g protein under 400 calories'), { minProtein: 40, maxCalories: 400 });
  assert.equal(find('Show me recipes under 500 calories').length, find('', { maxCalories: 500 }).length);
  const quick = find('quick and easy vegetarian dinners'); assert.ok(quick.some((r) => r.id === 'sample-soy-bolognese') && quick.every((r) => r.timeMinutes <= 30 && r.mealTypes.includes('dinner') && r.diets.includes('vegetarian')));
  assert.ok(find('fish').length >= 3 && !titles(find('lunch without fish')).some((x) => /tuna|salmon/.test(x)));
  assert.ok(find('vegetarian dinners').length >= 2);
  assert.deepEqual(titles(find('something with salmon')).sort(), titles(find('salmon')).sort()); assert.ok(titles(find('lohi')).every((x) => titles(find('salmon')).includes(x)));
  assert.equal(find('harbour hanna').length, SAMPLES.filter((r) => r.creator.name === 'Harbour Hanna').length);
  assert.ok(find('chicken').length >= 2 && find('chicken').every((r) => /chicken/i.test(r.title + r.ingredients.map((i) => i.name))));
  assert.ok(!titles(find('dinner without chicken')).some((x) => /chicken/i.test(x)));
  assert.ok(find('no meat').every((r) => r.diets.includes('vegetarian')));
  assert.ok(find('finnish dinner').length >= 2 && find('finnish dinner').every((r) => r.cuisine === 'finnish' && r.mealTypes.includes('dinner')));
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
  assert.equal(convertTemperatures('Heat the oven to 350 degrees. Then 425 F.', 'metric'), 'Heat the oven to 175 °C. Then 220 °C.');
  assert.equal(convertTemperatures('Heat to 200 degrees, use 300 g flour', 'metric'), 'Heat to 200 degrees, use 300 g flour');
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
  const id = (s) => line(s).catalogueId;
  assert.deepEqual(['2 tbsp peanut butter', '200 g cream cheese', '1 l chicken stock', '1 tbsp rice vinegar', '2 tsp garlic powder', '1 cup buttermilk'].map(id), ['peanut-butter', 'cream-cheese', 'chicken-stock', 'vinegar', 'garlic-powder', 'buttermilk']);
  for (const s of ['1 dl gluten free oats', '1 tbsp almond butter', '2 dl vegaaninen juusto', '2 tea towels']) assert.equal(id(s), null, s);
  for (const [s, want] of [['100 g goat cheese', 'goat-cheese'], ['2 bananas', 'banana'], ['ananas', 'pineapple']]) assert.equal(id(s), want, s);
  for (const [s, amount, unit, want] of [['milk 1 l', 1, 'l', 'milk'], ['Chicken breast - 200g', 200, 'g', 'chicken-breast'], ['eggs 6', 6, 'pcs', 'egg'], ['flour 00', null, 'pcs', 'flour']]) { const i = parseIngredientLine(s); assert.deepEqual([i.amount, i.unit, i.catalogueId], [amount, unit, want], s); }
  assert.deepEqual(['400 g perunaa', '2 sipulia', '3 valkosipulinkynttä', '2 dl riisiä', '500 g jauhelihaa', '1 prk tomaattimurskaa', '2 rkl öljyä', '1 tl suolaa', '4 porkkanaa', '400 g lohta', '200 g kanan rintafileetä'].map(id).slice(0, 10), ['potato', 'onion', 'garlic', 'basmati-rice', 'mixed-mince', 'crushed-tomatoes', 'rapeseed-oil', 'salt', 'carrot', 'salmon']);
  assert.deepEqual(q('28 oz. can crushed tomatoes'), [28, 'oz', 'crushed tomatoes', '', 'crushed-tomatoes']);
  assert.equal(q('3 valkosipulinkynttä')[1], 'clove');
  assert.deepEqual(q('1 (15-ounce) can black beans, drained'), [15, 'oz', 'black beans', 'drained', 'black-beans']);
  assert.deepEqual(q('Juice of 1 lemon'), [1, 'pcs', 'lemon', 'juice', 'lemon']); assert.deepEqual(q('ripaus suolaa').slice(0, 2), [1, 'pinch']); assert.equal(q('1 head of broccoli')[2], 'broccoli');
  assert.equal(id('3 cups cooked white rice'), 'rice-cooked'); assert.equal(id('2 cups cooked quinoa'), null);
  assert.equal(line('2 dl coconut milk').catalogueId, 'coconut-milk');
  assert.equal(parseNumber('abc'), null); assert.equal(parseNumber('1/0'), null);
});
test('diets are never guessed when an ingredient is unknown', () => {
  assert.equal(suggestDiets([ingredient({ name: 'tofu' }), ingredient({ name: 'mystery sauce' })]), null);
  assert.ok(!suggestDiets([ingredient({ name: 'cream' })]).includes('lactose-free'));
  assert.ok(suggestDiets([ingredient({ name: 'lactose-free cooking cream' })]).includes('lactose-free'));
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
  assert.equal(youtubeId('https://youtube.com/shorts/a1-B?x=1'), 'a1-B'); assert.equal(youtubeId('https://youtu.be/abc?si=1'), 'abc'); assert.equal(checkLink('https://youtube.com/@someone').reason, 'notVideo');
  const tt = await importFromLink('https://www.tiktok.com/@testcook/video/12');
  assert.ok(tt.needsText); assert.equal(tt.known.creator, '@testcook');
  const r = importFromCaption('Some video\n2 eggs\n100 g tofu', 'https://youtu.be/abc', { title: 'Egg tofu', creator: 'Test Cook' });
  assert.deepEqual([r.title, r.creator.name, r.source.platform], ['Egg tofu', 'Test Cook', 'youtube']);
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
test('Finnish recipe text', () => {
  const r = parseRecipeText('Helppo lohikeitto\n4 annosta\nAinekset:\n400 g lohta\n6 perunaa\n1 sipuli\n2 dl kermaa\nValmistusohje:\n1. Keitä perunat.\n2. Lisää lohi.');
  assert.equal(r.servings, 4); assert.deepEqual(r.ingredients.map((i) => i.catalogueId), ['salmon', 'potato', 'onion', 'cream']); assert.equal(r.steps.length, 2);
});
test('wrapped screenshot lines are joined', () => {
  assert.equal(joinWrapped('2. Fry the prawns and the peas until they are\nhot all the way through.\n3. Serve.'), '2. Fry the prawns and the peas until they are hot all the way through.\n3. Serve.');
  assert.equal(joinWrapped('200 g tofu\nsalt'), '200 g tofu\nsalt');
  assert.equal(minutes('PT1H30M'), 90); assert.equal(minutes('PT45M'), 45); assert.equal(minutes(''), null);
});
test('prices', () => {
  const item = (s) => ({ ...line(s), recipes: [] });
  const potato = item('1.3 kg potatoes'), onion = item('2 onions');
  let p = addPrice([], potato, { chain: 'lidl', store: '', price: 1.99, amount: 1, unit: 'kg' });
  p = addPrice(p, potato, { chain: 'k', store: 'K-Market', price: 2.2, amount: 2, unit: 'kg' });
  assert.ok(Math.abs(cost(potato, p[0]).buy - 3.98) < 1e-9); assert.equal(cheapest(p, potato).p.chain, 'k');
  p = addPrice(p, potato, { chain: 'k', store: 'K-Market', price: 5, amount: 2, unit: 'kg' }); assert.equal(p.length, 2); assert.equal(cheapest(p, potato).p.chain, 'lidl');
  p = addPrice(p, onion, { chain: 'lidl', store: '', price: 1.5, amount: 1, unit: 'kg' }); // pieces against weight
  assert.equal(cost(onion, p.at(-1)).buy, 1.5); assert.ok(Math.abs(cost(onion, p.at(-1)).used - 0.33) < 0.001);
  assert.equal(cost(item('2 cans dragon beans'), { price: 1, amount: 400, unit: 'g' }), null);
  assert.ok(isOld({ date: '2026-01-01' })); assert.ok(!isOld({ date: new Date().toISOString() }));
  const c = recipeCost(p, { servings: 2, ingredients: [potato, onion, item('salt')] }); assert.deepEqual([c.count, c.of], [2, 2]); assert.ok(Math.abs(c.perServing - (1.3 * 1.99 + 0.33) / 2) < 0.01);
});
test('AI search server: who may ask, and what comes back', async () => {
  const { handle } = await import('../supabase/functions/ai-search/handler.js');
  const calls = []; let verdict = 'ok', answer = {}, ai = 200;
  const json = (b, status = 200) => new Response(JSON.stringify(b), { status });
  const net = async (url, o = {}) => {
    calls.push([url, o]);
    if (url.endsWith('/user')) return o.headers.authorization === 'Bearer good' ? json({ id: 'u1' }) : json({}, 401);
    if (url.includes('/rpc/')) return json(verdict);
    if (url.includes('/library_recipes')) return json([{ id: 'x1', data: { title: 'Tofu video', ingredients: [{ name: 'tofu' }, null], nutrition: { protein: 30 }, steps: ['SECRET STEP'] } }]);
    return json({ candidates: [{ content: { parts: [{ text: 'thinking', thought: true }, { text: JSON.stringify(answer) }] } }] }, ai);
  };
  const post = async (body, token = 'good', config = {}) => { const r = await handle(new Request('https://s/f', { method: 'POST', headers: { authorization: `Bearer ${token}` }, body: JSON.stringify(body) }), { url: 'https://db', publicKey: 'pub', secretKey: 'sec', aiKey: 'AI', ...config }, net); return [r.status, await r.json()]; };
  const ask = { query: 'tofu', recipes: [{ id: 'own', title: 'Mine', steps: ['PRIVATE'], ingredients: ['egg'] }, null, 5] };
  assert.deepEqual(await post(ask, 'bad'), [401, { error: 'signin' }]);
  assert.deepEqual(await post({ query: ' ' }), [400, { error: 'query' }]);
  assert.deepEqual(await post(ask, 'good', { aiKey: '' }), [503, { error: 'setup' }]);
  verdict = 'plan'; assert.deepEqual(await post(ask), [403, { error: 'plan' }]); verdict = 'limit'; assert.deepEqual(await post(ask), [429, { error: 'limit' }]);
  assert.ok(!calls.some(([u]) => u.includes('googleapis')), 'the AI is never paid for without a plan');
  verdict = 'ok'; answer = { results: [{ n: 1, reason: 'Has tofu' }, { n: 1, reason: 'again' }, { n: 99, reason: 'invented' }, { n: 0, reason: 'x'.repeat(900) }] };
  const [status, { results }] = await post(ask);
  assert.equal(status, 200); assert.deepEqual(results.map((r) => r.id), ['lib-x1', 'own']); assert.equal(results[1].reason.length, 160);
  const sent = calls.at(-1)[1].body; assert.ok(sent.includes('Tofu video') && !/SECRET|PRIVATE/.test(sent));
  answer = 'nonsense'; assert.deepEqual((await post(ask))[1], { results: [] });
  ai = 500; assert.deepEqual(await post(ask), [502, { error: 'failed' }]);
  const pre = await handle(new Request('https://s/f', { method: 'OPTIONS' }), {}, net); assert.equal(pre.status, 204); assert.equal(pre.headers.get('access-control-allow-origin'), 'https://mutlr.github.io');
});
test('recipe pages read on the phone, without a server', async () => {
  const pages = {
    'https://a.example.com/soup': '<html><head><script type="application/ld+json">{broken</script><script type="application/ld+json">{"@graph":[{"@type":"WebPage"},{"@type":["Recipe"],"name":"Leek &amp; potato soup","author":[{"name":"Site Cook"}],"recipeYield":["4"],"totalTime":"PT1H5M","recipeIngredient":["1 kg potatoes","2 leeks"],"recipeInstructions":[{"@type":"HowToStep","text":"Boil."},{"@type":"HowToSection","itemListElement":[{"text":"Blend."}]}],"nutrition":{"calories":"210 kcal","proteinContent":"6 g"}}]}</script></head></html>',
    'https://b.example.com/keitto': '<html><head><meta property="og:title" content="Arjen keitto"><meta property="og:site_name" content="Keitti&ouml;"></head><body><nav><ul><li>2 menu links</li></ul></nav><article><p>Tarina.<script>var x=1</script></p><h3>Ainekset</h3><p>4 annosta</p><ul><li>400 g kananrintafileet&auml;</li><li>5 perunaa</li></ul><h3>Ohje</h3><ol><li>Paista kana.</li><li>Keit&auml;.</li></ol></article></body></html>',
    'https://c.example.com/about': '<html><body><main><p>Just a story.</p></main></body></html>',
  };
  const real = globalThis.fetch;
  globalThis.fetch = async (u) => (pages[u] ? new Response(pages[u], { headers: { 'content-type': 'text/html' } }) : new Response('', { status: 404 }));
  try {
    const soup = (await importFromLink('https://a.example.com/soup')).recipe;
    assert.deepEqual([soup.title, soup.creator.name, soup.servings, soup.timeMinutes, soup.ingredients.length, soup.steps, soup.nutrition.calories], ['Leek & potato soup', 'Site Cook', 4, 65, 2, ['Boil.', 'Blend.'], 210]);
    const keitto = (await importFromLink('https://b.example.com/keitto')).recipe;
    assert.deepEqual([keitto.title, keitto.creator.name, keitto.servings, keitto.ingredients.map((i) => i.catalogueId), keitto.steps.length], ['Arjen keitto', 'Keittiö', 4, ['chicken-breast', 'potato'], 2]);
    assert.equal((await importFromLink('https://c.example.com/about')).reason, 'siteClosed');
    assert.equal((await importFromLink('https://d.example.com/gone')).reason, 'siteClosed');
  } finally { globalThis.fetch = real; }
});

test('a list pasted without its title keeps its first ingredient', () => {
  const r = parseRecipeText('200 g tofu\n1 dl rice\n1. Fry the tofu.');
  assert.equal(r.title, ''); assert.deepEqual(r.ingredients.map((i) => i.catalogueId), ['tofu', 'basmati-rice']);
  assert.equal(parseRecipeText('15 minute pasta\n200 g pasta').title, '15 minute pasta');
});

test('a user name above the caption is the creator, not the title', () => {
  const r = parseRecipeText('cook.tester\nCreamy salmon pasta\nIngredients:\n300 g salmon fillet');
  assert.equal(r.title, 'Creamy salmon pasta'); assert.equal(r.creator.name, '@cook.tester');
  assert.equal(parseRecipeText('porridge\n2 dl oats').title, 'porridge');
});

test('messy captions: one line, short macros, tins, scoops, prep plus cooking time', () => {
  const one = parseRecipeText('the BEST tomato pasta ingredients: 200g pasta, 1 can chopped tomatoes, 3 garlic cloves. method: boil pasta. fry garlic. #pasta');
  assert.equal(one.title, 'the BEST tomato pasta'); assert.equal(one.ingredients.length, 3); assert.ok(one.steps.length);
  const m = parseRecipeText('Wraps\n450 kcal | 42P | 38C | 12F\nIngredients:\n500 g chicken breast\nHow to:\nFor the wrap:\nFry it.\nFollow @fit for more').nutrition;
  assert.deepEqual([m.calories, m.protein, m.carbs, m.fat, m.estimated], [450, 42, 38, 12, false]);
  assert.deepEqual(parseRecipeText('Wraps\nIngredients:\n1 egg\nHow to:\nFor the wrap:\nFry it.\nFollow @fit for more').steps, ['Fry it.']);
  assert.equal(parseRecipeText('Tacos\nPrep: 10 min\nCook: 20 min\nIngredients:\n1 egg').timeMinutes, 30);
  const line = (x) => { const i = parseIngredientLine(x); return [i.amount, i.unit, i.catalogueId]; };
  assert.deepEqual(line('2 x 400g tins chickpeas'), [2, 'can', 'chickpeas']); assert.deepEqual(line('1 scoop protein powder'), [30, 'g', 'whey']); assert.deepEqual(line('1 stick butter'), [113, 'g', 'butter']);
});

test('wording found on real recipe sites', () => {
  const line = (x) => { const i = parseIngredientLine(x); return [i.amount, i.unit, i.name, i.note]; };
  assert.deepEqual(line('2 and 1/2 cups (285g) flour*'), [2.5, 'cup', 'flour', '']);
  assert.deepEqual(line('4 fluid ounces apple juice'), [4, 'floz', 'apple juice', '']);
  assert.deepEqual(line('a handful of walnuts'), [null, 'pcs', 'walnuts', 'a handful']);
  assert.equal(parseIngredientLine('1 tsp paprika').category, 'spices'); assert.equal(parseIngredientLine('2 paprika').category, 'produce');
});

test('pages that mark the recipe in their text keep the page footer out of the steps', () => {
  const r = fromPage(`<main><div itemscope itemtype="http://schema.org/Recipe"><h1 itemprop="name">Oat bars</h1><span itemprop="recipeYield">8 bars</span><meta itemprop="totalTime" content="PT25M">
    <p itemprop="ingredients">For the base:</p><p itemprop="ingredients">200 g <a href="/x">oats</a></p><p itemprop="ingredients">2 eggs</p>
    <div itemprop="recipeInstructions"><ol><li>Mix.</li><li>Bake.</li></ol></div></div><p>Related posts</p></main>`);
  assert.deepEqual([r.title, r.servings, r.timeMinutes, r.ingredients.length, r.steps], ['Oat bars', 8, 25, 2, ['Mix.', 'Bake.']]);
});

test('cheapest store: compares only what every store has a price for', () => {
  const item = (x) => ({ ...line(x), id: x }), [milk, eggs, rice, tofu] = ['1 l milk', '10 pcs eggs', '1 kg rice', '200 g tofu'].map(item), all = [milk, eggs, rice, tofu];
  const at = (chain) => (p, [i, price, amount, unit]) => addPrice(p, i, { chain, store: '', price, amount, unit });
  let p = [[milk, 1, 1, 'l'], [eggs, 3, 10, 'pcs'], [rice, 2, 1, 'kg']].reduce(at('k'), []);
  assert.equal(compareStores(p, all).ranked.length, 0); assert.equal(compareStores(p, all).few.length, 1); assert.equal(compareStores([], all).few.length, 0); assert.equal(compareStores(p, []).ranked.length, 0);
  p = [[milk, 1.2, 1, 'l'], [eggs, 2, 10, 'pcs']].reduce(at('lidl'), p);
  let c = compareStores(p, all); // Lidl's sum is lower only for the two items that both have
  assert.deepEqual([c.ranked.map((x) => x.chain), c.common, c.of], [['lidl', 'k'], 2, 4]); assert.ok(Math.abs(c.ranked[0].total - 3.2) < 1e-9); assert.ok(Math.abs(c.saving - 0.8) < 1e-9); assert.ok(Math.abs(c.split.saves - 0.2) < 1e-9); assert.deepEqual(c.ranked[0].missing.map((i) => i.id), ['1 kg rice', '200 g tofu']);
  p = [[tofu, 0.1, 200, 'g']].reduce(at('s'), p); // one very cheap item doesn't win, and doesn't spoil the comparison
  c = compareStores(p, all); assert.deepEqual([c.ranked.map((x) => x.chain), c.few.map((x) => x.chain)], [['lidl', 'k'], ['s']]);
});
test('undo on a shared list keeps what others did meanwhile', () => {
  const i = (id, checked = false) => ({ id, checked }), before = [i('a'), i('b'), i('c')];
  assert.deepEqual(putBack([i('c', true), i('new')], before, new Set(['b'])), [i('b'), i('c', true), i('new')]); // a was removed by someone else
});
test('sync: two phones end up the same, whatever happened on each', () => {
  // A small server, and phones that sync with it the way src/sync.js does.
  const server = new Map(), wire = (x) => JSON.parse(JSON.stringify(x)); let seq = 0;
  const phone = () => ({ has: new Map(), base: {}, cursor: 0 });
  const sync = (p) => {
    const rows = [...server].filter(([, r]) => r.seq > p.cursor && (p.cursor || r.data)).map(([key, r]) => ({ kind: key.split('/')[0], id: key.split('/')[1], data: wire(r.data) }));
    const m = merge(p.has, p.base, rows); p.has = m.next; p.base = m.base;
    for (const c of changes(p.has, p.base)) { server.set(`${c.kind}/${c.id}`, { data: c.data, seq: ++seq }); if (c.data) p.base[`${c.kind}/${c.id}`] = fingerprint(c.data); else delete p.base[`${c.kind}/${c.id}`]; }
    p.cursor = seq;
  };
  const same = (...ps) => ps.every((p) => canonical([...p.has].sort()) === canonical([...ps[0].has].sort()));
  const a = phone(), b = phone();
  a.has.set('recipe/1', { id: '1', title: 'Soup' }); a.has.set('item/m', { id: 'm', name: 'milk', checked: false }); sync(a); sync(b); assert.ok(same(a, b)); assert.equal(b.has.size, 2);
  const quiet = seq; sync(a); sync(b); assert.equal(seq, quiet, 'nothing is sent when nothing changed');
  a.has.delete('recipe/1'); sync(a); sync(b); assert.equal(b.has.has('recipe/1'), false);
  a.has.set('item/m', { id: 'm', name: 'milk', checked: true }); b.has.set('item/m', { checked: false, id: 'm', name: 'oat milk' }); sync(a); sync(b); sync(a); assert.ok(same(a, b)); assert.deepEqual(a.has.get('item/m'), { id: 'm', name: 'oat milk', checked: true });
  a.has.set('recipe/2', { id: '2', title: 'Pie' }); sync(a); sync(b); a.has.set('recipe/2', { id: '2', title: 'Apple pie' }); b.has.set('recipe/2', { id: '2', title: 'Fish pie' }); sync(a); sync(b); sync(a);
  assert.ok(same(a, b)); assert.deepEqual([...a.has.values()].map((x) => x.title).filter(Boolean).sort(), ['Apple pie', 'Fish pie']);
  a.has.delete('recipe/2'); b.has.set('recipe/2', { id: '2', title: 'Better pie' }); sync(a); sync(b); sync(a); assert.ok(same(a, b)); assert.equal(a.has.get('recipe/2').title, 'Better pie', 'an edit beats a deletion');
  const c = phone(); sync(c); assert.ok(same(a, c), 'a new phone gets everything');
  // Many random edits on three phones that are online at different times.
  let n = 7; const rnd = (k) => { n = (n * 1103515245 + 12345) % 2147483648; return Math.floor((n / 2147483648) * k); };
  for (let i = 0; i < 600; i++) { const p = [a, b, c][rnd(3)], key = `item/${rnd(12)}`; if (rnd(4) === 0) p.has.delete(key); else p.has.set(key, { id: key.slice(5), amount: rnd(9), checked: rnd(3) === 0 }); if (rnd(3) === 0) sync(p); }
  for (const p of [a, b, c, a, b, c]) sync(p); assert.ok(same(a, b, c));
});
test('sync: data from the server is made safe first', () => {
  assert.equal(readItem('1', {}), null); assert.equal(readItem('1', null), null); assert.equal(readItem('1', { name: 5 }), null);
  assert.deepEqual(readItem('1', { name: 'milk', unit: 'toString', category: 'x', amount: 'NaN', recipes: [1, 'Soup'], checked: 'yes', extra: 1 }), { id: '1', catalogueId: null, name: 'milk', nameFi: '', amount: null, unit: 'pcs', category: 'other', checked: false, recipes: ['Soup'] });
  assert.equal(canonical({ b: 1, a: { d: 1, c: 'x\u0000y\ud83d' } }), '{"a":{"c":"xy","d":1},"b":1}'); assert.equal(canonical('\ud83d\ude00'), '"\ud83d\ude00"');
  const price = { key: 'milk', chain: 'k', store: '' }; assert.deepEqual(onePricePerStore([{ ...price, id: '1', date: '2026-01-02' }, { ...price, id: '2', date: '2026-01-01' }]).map((p) => p.id), ['1']);
});

test('videos: YouTube plays in the app, the others only get a link', async () => {
  const { videoOf, playerHeight } = await import('../src/lib/video.js');
  for (const u of ['https://youtu.be/abc12345678', 'https://m.youtube.com/watch?v=abc12345678&t=3']) assert.match(videoOf(u).embed, /^https:\/\/www\.youtube-nocookie\.com\/embed\/abc12345678\?/, u);
  assert.equal(videoOf('https://www.youtube.com/shorts/abc12345678').tall, true);
  for (const u of ['https://www.tiktok.com/@a/video/12', 'https://www.instagram.com/reel/Ab_1/']) assert.equal(videoOf(u).embed, null, u);
  for (const u of ['https://example.com/pie', '', undefined, 'https://www.tiktok.com/@a']) assert.equal(videoOf(u), null, String(u));
  assert.deepEqual([playerHeight(288), playerHeight(640), playerHeight(320, true)], [200, 360, 520]);
});

test('amounts the way people type them on a list', () => {
  for (const [line, amount, unit, name] of [['2 x 400 g tomato', 800, 'g', 'tomato'], ['3 × 125 g mozzarella', 375, 'g', 'mozzarella'], ['2 x 1.5 l water', 3, 'l', 'water'], ['milk, 2 l', 2, 'l', 'milk'], ['eggs x 6', 6, 'pcs', 'eggs'], ['coffee x2', 2, 'pcs', 'coffee'], ['2x400g cans chopped tomatoes', 2, 'can', 'chopped tomatoes'], ['2 x eggs', 2, 'pcs', 'eggs']]) {
    const r = parseIngredientLine(line); assert.deepEqual([r.amount, r.unit, r.name], [amount, unit, name], line);
  }
});

test('real parmesan is not vegetarian', () => {
  assert.ok(!suggestDiets([ingredient({ name: 'pasta' }), ingredient({ name: 'parmesan' })]).includes('vegetarian'));
  assert.ok(suggestDiets([ingredient({ name: 'pasta' }), ingredient({ name: 'feta' })]).includes('vegetarian'));
});
