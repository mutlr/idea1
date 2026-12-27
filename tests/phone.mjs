/** Drives the real app in Chromium on a phone-sized touch screen. Screenshots go to SHOTS (optional). */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { serve } from '../tools/serve.mjs';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT ?? 'playwright');
const PORT = 8099, URL0 = `http://localhost:${PORT}/kauha/`, SHOTS = process.env.SHOTS;
let server = await serve(PORT, { '/src/config.js': "export default { url: '', key: '' };" });
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (Linux; Android 15; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36' });
const cors = { 'access-control-allow-origin': '*' };
const step1 = (text) => ({ uid: 1, name: '', text: `<p>${text}</p>`, image: 0 });
const POSTS = {
  'plugin-stew': [{ link: '', title: { rendered: 'Blog post' }, content: { rendered: '<p>Story</p><div class="wprm-recipe-container" id="wprm-recipe-container-77"></div>' }, _embedded: { author: [{ name: 'Test Blogger' }] } }],
  'card-pasta': [{ title: { rendered: 'Card pasta' }, content: { rendered: '<div class="tasty-recipes"><h2 class="tasty-recipes-title">Card pasta</h2><a class="tasty-recipes-author-name">Tess T</a><span class="tasty-recipes-yield">4 servings</span><span class="tasty-recipes-total-time">1 hour 10 minutes</span><div class="tasty-recipes-ingredients"><ul><li>12 ounces penne</li><li>2 cups marinara sauce</li></ul></div><div class="tasty-recipe-instructions"><ol><li>Boil the pasta.</li><li>Stir in the sauce.</li></ol></div></div>' }, _embedded: {} }],
  'kanakeitto': [{ title: { rendered: 'Arjen kanakeitto &#8211; helppo' }, content: { rendered: '<p>Tarina.</p><h3>Ainekset</h3><p>4 annosta</p><ul><li>400 g kananrintafileetä</li><li>5 perunaa</li><li>2 dl kermaa</li></ul><h3>Ohje</h3><ol><li>Paista kana.</li><li>Keitä kaikki kypsäksi.</li></ol>' }, _embedded: { author: [{ name: 'Testi Bloggaaja' }] } }],
  'no-recipe-here': [{ title: { rendered: 'My kitchen' }, content: { rendered: '<p>Just a story.</p>' } }],
};
const WPRM = { recipe: { name: 'Plugin &amp; stew', author_name: '', servings: '6', total_time: '120', ingredients: [{ name: '', ingredients: [{ amount: '1 ½', unit: 'lb.', name: 'boneless chicken thighs', notes: 'trimmed, $6.10' }, { amount: '28', unit: 'oz. can', name: 'crushed tomatoes', notes: '' }, { amount: '2', unit: '', name: 'garlic cloves', notes: 'minced' }] }], instructions: [{ name: '', instructions: [step1('Heat the oven to 400°F.'), step1('Bake for <strong>40</strong> minutes.')] }], nutrition: { calories: 465, protein: 35, carbohydrates: 23, fat: 21 }, tags: { course: [{ name: 'Main Course' }], cuisine: [{ name: 'American' }] } } };
const YT = { title: 'Crispy tofu bowl', channelTitle: 'Tofu Tester', description: 'Best bowl!\n\nIngredients:\n200 g tofu\n1 dl rice\n\nMethod:\n1. Fry the tofu.\n2. Serve on rice.' };
const asked = [];
await ctx.route((u) => u.port !== String(PORT), async (route) => {
  const u = new URL(route.request().url()); asked.push(u.href);
  const json = (body, status = 200) => route.fulfill({ status, headers: cors, contentType: 'application/json', body: JSON.stringify(body) });
  if (u.pathname.endsWith('/wp/v2/posts') && u.hostname === 'blog.example.com') return json(POSTS[u.searchParams.get('slug')] ?? []);
  if (u.pathname.endsWith('/wprm_recipe/77')) return json(WPRM);
  if (u.hostname === 'www.googleapis.com') return u.searchParams.get('key') === 'good-key' ? json({ items: [{ snippet: YT }] }) : json({ error: {} }, 400);
  if (u.pathname === '/oembed') return json({ title: 'Crispy tofu bowl', author_name: 'Tofu Tester' });
  if (u.hostname === 'import.example.dev') return !u.search.includes('closed') ? json({ error: 'noRecipe' }, 404) : json({ recipe: { '@type': 'Recipe', name: 'Server soup', author: { name: 'Site Cook' }, recipeYield: ['4', '4 servings'], totalTime: 'PT35M', recipeIngredient: ['1 kg potatoes', '2 leeks'], recipeInstructions: [{ '@type': 'HowToStep', text: 'Boil.' }, { '@type': 'HowToSection', itemListElement: [{ text: 'Blend.' }] }], nutrition: { calories: '210 kcal', proteinContent: '6 g' } } });
  if (route.request().isNavigationRequest()) return route.fulfill({ body: 'original' });
  return route.abort();
});
const page = await ctx.newPage();
page.setDefaultTimeout(5000);
const problems = [];
page.on('pageerror', (e) => problems.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') problems.push(m.text()); });
const shot = async (n, full = false) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${n}.png`, fullPage: full }); };
const go = async (h) => { await page.goto(URL0 + h); await page.locator('#view > *').first().waitFor(); };
const nav = async (n) => { await page.locator(`#nav a[data-tab=${n}]`).tap(); await page.locator(`#view.view-${n}`).waitFor(); };
const count = () => page.locator('#grid > li').count();
const h1 = (x) => page.locator('h1', { hasText: x }).waitFor();
const btn = (name) => page.getByRole('button', { name, exact: true });
const fits = async (w) => { const r = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth]); assert.ok(r[0] <= r[1], `${w}: page is ${r[0]} wide on a ${r[1]} screen`); };
let failed = 0;
const step = async (name, fn) => { try { await fn(); await fits(name); console.log(`ok   ${name}`); } catch (e) { failed++; console.log(`FAIL ${name}\n     ${String(e.message).split('\n').slice(0, 14).join('\n     ')}`); await shot(`fail-${failed}`).catch(() => {}); if (failed >= 3 || !(await page.locator('#nav a').count().catch(() => 0))) { console.log('Stopping early.', problems); process.exit(1); } } };

await step('Discover shows 12 sample cards with all details', async () => {
  await go(''); assert.equal(await count(), 12); assert.equal(await page.locator('.card .badge', { hasText: 'Sample' }).count(), 12);
  const c = await page.locator('.card').first().innerText(); assert.match(c, /Lifting|Weeknight|Harbour|Green|Reino/); assert.match(c, /g protein/); assert.match(c, /kcal · \d+ min/);
  await shot('discover');
});
await step('Plain-English search with removable chips', async () => {
  await page.locator('.search input').fill('high protein breakfast under 500 calories'); assert.equal(await count(), 2);
  assert.equal(await page.locator('#active .chip').count(), 3); await shot('search');
  await page.locator('#active .chip', { hasText: 'Breakfast' }).tap(); assert.ok(await count() > 2);
  await page.locator('.search input').fill('unicorn steak'); await page.locator('.empty').waitFor(); await shot('noresults');
  await btn('Clear search and filters').tap(); assert.equal(await count(), 12);
});
await step('Tap meals and foods to browse', async () => {
  const names = () => page.locator('.card-title').allInnerTexts(); const food = (n) => page.locator(`[data-food=${n}]`);
  await btn('Breakfast').tap(); assert.equal(await count(), 3); await btn('Dessert').tap(); assert.equal(await count(), 4); await btn('All').tap(); assert.equal(await count(), 12);
  await food('chicken').tap(); assert.equal(await count(), 2); await food('fish').tap(); assert.equal(await count(), 5); await page.waitForTimeout(150); await shot('foods');
  await btn('Lunch').tap(); assert.equal(await count(), 3); await page.locator('.card').first().tap(); await btn('Back').tap(); await h1('What are you cooking'); assert.equal(await count(), 3); assert.equal(await food('fish').getAttribute('aria-pressed'), 'true');
  await btn('All').tap(); await food('chicken').tap(); await food('fish').tap(); await food('egg').tap(); assert.ok(!(await names()).some((n) => /meatballs/.test(n))); assert.equal(await count(), 2);
  await btn('Dessert').tap(); await page.locator('.empty').waitFor(); await btn('Clear search and filters').tap(); assert.equal(await count(), 12); assert.equal(await btn('All').getAttribute('aria-pressed'), 'true');
  for (const b of await page.locator('[data-food]').all()) { await b.tap(); assert.ok(await count() > 0); await b.tap(); }
});
await step('Every filter group works from the sheet', async () => {
  const cases = [['minProtein', '20', 11], ['minProtein', '30', 10], ['minProtein', '40', 7], ['minProtein', '50', 3], ['maxCalories', '400', 4], ['maxTime', '10', 3], ['meals', 'dessert', 1], ['cuisines', 'finnish', 4], ['diets', 'vegan', 2]];
  for (const [n, v, want] of cases) {
    await page.locator('#filters').tap(); await page.locator(`dialog input[name=${n}][value="${v}"]`).tap();
    assert.match(await page.locator('#fshow').innerText(), new RegExp(`Show ${want} `), `${n} ${v}`);
    await page.locator('#fshow').tap(); assert.equal(await count(), want, `${n} ${v}`);
    await page.locator('#filters').tap(); await page.locator('#fclear').tap(); await page.locator('#fshow').tap(); assert.equal(await count(), 12);
  }
  await page.locator('#filters').tap(); await page.locator('#fi').fill('kananmuna'); await page.locator('#fadd').tap(); await page.locator('dialog input[value=breakfast]').tap(); await page.waitForTimeout(200); await shot('filters');
  await page.locator('#fshow').tap(); assert.equal(await count(), 2); await page.locator('#active .chip').first().tap(); assert.equal(await count(), 3); await btn('All').tap(); assert.equal(await count(), 12);
});
await step('AI search and accounts say they are not switched on', async () => {
  await page.locator('.ask').tap(); await page.locator('.notice', { hasText: 'switched on yet' }).waitFor(); await shot('ai-off'); await btn('Back').tap();
  await page.getByRole('link', { name: 'Account' }).tap(); await page.locator('.notice', { hasText: 'switched on yet' }).waitFor(); await btn('Back').tap(); await h1('What are you cooking');
});
await step('Sort by protein, calories and time', async () => {
  const read = async (re) => (await page.locator('.card').allInnerTexts()).map((t) => +t.match(re)[1]);
  const asc = (a) => a.every((v, i) => !i || a[i - 1] <= v);
  await page.locator('#sort').selectOption('calories'); assert.ok(asc(await read(/(\d+) kcal/)));
  await page.locator('#sort').selectOption('time'); assert.ok(asc(await read(/(\d+) min/)));
  await page.locator('#sort').selectOption('protein'); assert.ok(asc((await read(/(\d+) g protein/)).map((x) => -x)));
});
await step('Recipe page: nutrition, steps, scaling, units', async () => {
  await page.locator('.card', { hasText: 'Oven salmon' }).tap(); await h1('Oven salmon'); await shot('recipe'); await shot('recipe-full', true);
  assert.match(await page.locator('.facts').innerText(), /624[\s\S]*49[\s\S]*48[\s\S]*24/); assert.equal(await page.locator('#steps li').count(), 5);
  const q = () => page.locator('#ings .qty').first().innerText();
  assert.equal((await q()).trim(), '350 g'); await btn('More servings').tap(); await btn('More servings').tap(); assert.equal((await q()).trim(), '700 g');
  await btn('US').tap(); assert.equal((await q()).trim(), '1½ lb'); assert.match(await page.locator('#steps').innerText(), /390 °F/); await shot('recipe-us', true);
  await btn('Metric').tap(); assert.match(await page.locator('#steps').innerText(), /200 °C/);
  for (let i = 0; i < 3; i++) await btn('Fewer servings').tap(); assert.ok(await btn('Fewer servings').isDisabled()); assert.equal((await q()).trim(), '175 g'); await btn('More servings').tap();
});
await step('Recipe page: Save, Open original on a sample, Add to list', async () => {
  await btn('Save').tap(); await btn('Saved').waitFor(); await btn('Open original').tap(); await page.locator('#toast', { hasText: 'fictional creator' }).waitFor();
  await btn('Add to shopping list').tap(); await btn('View list').tap(); await h1('Shopping list'); assert.equal(await page.locator('.item').count(), 8);
  await page.goBack(); await h1('Oven salmon'); await btn('Back').tap(); await h1('What are you cooking');
});
await step('Shopping list combines two recipes', async () => {
  await page.locator('.card', { hasText: 'Turkey meatballs' }).tap(); await btn('Add to shopping list').tap(); await btn('View list').tap();
  await h1('Shopping list'); const potato = page.locator('.item', { hasText: 'peruna' }); assert.equal(await potato.count(), 1); assert.match(await potato.innerText(), /1\.3 kg/); await shot('list');
});
await step('Shopping list: add, combine, tick, edit, delete, undo', async () => {
  const add = async (s) => { await page.locator('#add input').fill(s); await page.locator('#add button').tap(); };
  const n = await page.locator('.item').count();
  await add('200 g potatoes'); await page.locator('#toast', { hasText: 'Combined' }).waitFor(); assert.match(await page.locator('.item', { hasText: 'peruna' }).innerText(), /1\.5 kg/);
  await add('1 pack napkins'); assert.equal(await page.locator('.item').count(), n + 1);
  await page.locator('.item label', { hasText: 'napkins' }).tap(); await page.locator('.aisle', { hasText: 'In the basket' }).locator('.item', { hasText: 'napkins' }).waitFor(); await shot('list-ticked', true);
  await btn('Edit napkins').tap(); await page.locator('dialog [name=name]').fill('paper towels'); await page.locator('dialog [name=amount]').fill('abc'); await btn('Save').tap(); await page.locator('dialog .error', { hasText: 'number' }).waitFor();
  await page.waitForTimeout(100); await shot('list-edit'); await page.locator('dialog [name=amount]').fill('4'); await btn('Save').tap(); assert.match(await page.locator('.item', { hasText: 'paper towels' }).innerText(), /4 packs/);
  await btn('Edit paper towels').tap(); await btn('Delete').tap(); assert.equal(await page.locator('.item', { hasText: 'paper towels' }).count(), 0);
  await btn('Undo').tap(); assert.equal(await page.locator('.item', { hasText: 'paper towels' }).count(), 1);
  await btn('Remove ticked').tap(); assert.equal(await page.locator('.item').count(), n);
});
await step('Import: helpful errors', async () => {
  await nav('import'); await shot('import', true); const e = page.locator('#link .error');
  await btn('Get recipe').tap(); assert.match(await e.innerText(), /Paste a link/);
  await page.locator('#link input').fill('hello'); await btn('Get recipe').tap(); assert.match(await e.innerText(), /look like a link/);
  await page.locator('#link input').fill('https://www.instagram.com/someone'); await btn('Get recipe').tap(); assert.match(await e.innerText(), /profile/);
});
const importLink = async (url) => { await nav('import'); await page.locator('#link input').fill(url); await btn('Get recipe').tap(); };
const openSetup = async () => { if (!await page.locator('#setup[open]').count()) await page.locator('summary').tap(); };
const save = async (title) => { await btn('Save recipe').tap(); await h1(title); };
await step('Import from a recipe website: recipe plugin, recipe card, plain Finnish article', async () => {
  await importLink('https://blog.example.com/2026/plugin-stew/'); await h1('Check before saving'); await page.locator('.notice', { hasText: 'Read from blog.example.com' }).waitFor(); await shot('review', true);
  assert.equal(await page.locator('[name=title]').inputValue(), 'Plugin & stew'); assert.equal(await page.locator('[name=creator]').inputValue(), 'Test Blogger'); assert.equal(await page.locator('[name=servings]').inputValue(), '6'); assert.equal(await page.locator('[name=calories]').inputValue(), '465');
  await page.locator('[name=title]').fill('Plugin stew, my way'); await save('Plugin stew, my way'); assert.match(await page.locator('.by').innerText(), /Test Blogger on website/); assert.equal(await page.locator('.eyebrow .badge').count(), 0);
  assert.match(await page.locator('#ings').innerText(), /680 g[\s\S]*kanan paistileike[\s\S]*795 g[\s\S]*2 cloves/); assert.match(await page.locator('#steps').innerText(), /205 °C[\s\S]*40 minutes/); await shot('imported');
  const [pop] = await Promise.all([ctx.waitForEvent('page'), btn('Open original').tap()]); await pop.waitForLoadState(); assert.equal(pop.url(), 'https://blog.example.com/2026/plugin-stew/'); await pop.close(); await btn('Back').tap();
  await importLink('https://blog.example.com/card-pasta/'); await h1('Check before saving'); assert.equal(await page.locator('[name=time]').inputValue(), '70'); assert.equal(await page.locator('.ing-row').count(), 2); await save('Card pasta'); await btn('Back').tap();
  await importLink('https://blog.example.com/kanakeitto/'); await h1('Check before saving'); assert.equal(await page.locator('.ing-row').count(), 3); assert.equal(await page.locator('.step-row').count(), 2); assert.equal(await page.locator('[name=servings]').inputValue(), '4'); await save('Arjen kanakeitto – helppo'); await btn('Back').tap();
});
await step('A closed site explains itself, and the import server reads it once added', async () => {
  await importLink('https://closed.example.org/soup'); await page.locator('#known', { hasText: 'doesn’t let the app read' }).waitFor(); assert.equal(await page.locator('#caption input[type=url]').inputValue(), 'https://closed.example.org/soup');
  await importLink('https://blog.example.com/no-recipe-here/'); await page.locator('#known', { hasText: 'doesn’t let the app read' }).waitFor();
  await openSetup(); await page.locator('[name=server]').fill('nope'); await btn('Save').tap(); await page.locator('#setup .error', { hasText: 'https://' }).waitFor(); await shot('setup', true);
  await page.locator('[name=server]').fill('https://import.example.dev'); await btn('Save').tap(); await page.locator('#toast', { hasText: 'Import settings saved' }).waitFor();
  await importLink('https://closed.example.org/soup'); await h1('Check before saving'); assert.equal(await page.locator('.step-row').count(), 2); assert.equal(await page.locator('[name=calories]').inputValue(), '210'); await save('Server soup'); await btn('Back').tap();
});
await step('YouTube: title and channel without a key, the whole recipe with one', async () => {
  await importLink('https://youtube.com/shorts/a1B2'); await page.locator('#known', { hasText: 'Crispy tofu bowl' }).waitFor(); assert.match(await page.locator('#known').innerText(), /by Tofu Tester/); await page.waitForTimeout(150); await shot('youtube');
  await page.locator('#caption textarea').fill('200 g tofu\n1 dl rice\n1. Fry the tofu.'); await btn('Read text').tap(); await h1('Check before saving'); assert.equal(await page.locator('[name=title]').inputValue(), 'Crispy tofu bowl'); assert.equal(await page.locator('[name=creator]').inputValue(), 'Tofu Tester'); await btn('Back').tap(); await h1('Import a recipe'); await btn('Discard').tap();
  await openSetup(); await page.locator('[name=key]').fill('bad'); await btn('Save').tap(); await importLink('https://youtube.com/shorts/a1B2'); await page.locator('#known', { hasText: 'Check your YouTube key' }).waitFor();
  await openSetup(); await page.locator('[name=key]').fill('good-key'); await btn('Save').tap(); await importLink('https://youtube.com/shorts/a1B2'); await h1('Check before saving'); assert.equal(await page.locator('.step-row').count(), 2); await save('Crispy tofu bowl'); assert.match(await page.locator('.by').innerText(), /on YouTube/); await btn('Back').tap();
});
const screenshot = async () => { const p = await browser.newPage({ viewport: { width: 390, height: 520 }, deviceScaleFactor: 2 }); await p.setContent('<body style="font:16px/1.5 sans-serif;padding:16px;white-space:pre-line">Speedy tofu rice\n\nIngredients:\n300 g tofu\n2 dl basmati rice\n1 tbsp soy sauce\n\nMethod:\n1. Cook the rice in plenty of salted water until it is soft and fluffy.\n2. Fry the tofu and serve.</body>'); const b = await p.screenshot(); await p.close(); return b; };
await step('TikTok and Instagram: credit and link kept, screenshot read on the device', async () => {
  await importLink('https://www.instagram.com/reel/C9x/'); await page.locator('#known', { hasText: 'Instagram doesn’t let' }).waitFor();
  await importLink('https://www.tiktok.com/@testcook/video/7311'); await page.locator('#known', { hasText: '@testcook' }).waitFor(); asked.length = 0;
  await page.locator('.file input').setInputFiles({ name: 's.png', mimeType: 'image/png', buffer: await screenshot() }); await page.locator('#ocr', { hasText: 'Check the text' }).waitFor({ timeout: 40000 }); await shot('ocr', true); assert.deepEqual(asked, []);
  await btn('Read text').tap(); await h1('Check before saving'); assert.equal(await page.locator('[name=title]').inputValue(), 'Speedy tofu rice'); assert.equal(await page.locator('.ing-row').count(), 3); assert.equal(await page.locator('.step-row').count(), 2); assert.equal(await page.locator('[name=creator]').inputValue(), '@testcook');
  await save('Speedy tofu rice'); assert.match(await page.locator('.by').innerText(), /@testcook on TikTok/); await btn('Back').tap();
});
await step('Prices: store links, type in, compare, totals, recipe cost', async () => {
  await nav('list'); const potato = page.locator('.item', { hasText: 'peruna' });
  await potato.locator('[data-price]').tap(); assert.deepEqual(await page.locator('.stores a').evaluateAll((l) => l.map((a) => a.href)), ['https://www.k-ruoka.fi/kauppa/tuotehaku?haku=peruna', 'https://www.s-kaupat.fi/hakutulokset?queryString=peruna', 'https://www.lidl.fi/q/search?q=peruna']);
  await btn('Save price').tap(); await page.locator('dialog .error', { hasText: 'price' }).waitFor(); await page.locator('dialog [name=price]').fill('1,99'); await page.locator('dialog [name=amount]').fill('1'); await page.locator('dialog [name=unit]').selectOption('kg'); await page.waitForTimeout(100); await shot('price'); await btn('Save price').tap();
  assert.match(await potato.innerText(), /€3\.98[\s\S]*K-Ruoka/);
  await potato.locator('[data-price]').tap(); await page.locator('dialog input[value=lidl]').tap(); await page.locator('dialog [name=store]').fill('Lidl Kamppi'); await page.locator('dialog [name=price]').fill('2.50'); await page.locator('dialog [name=amount]').fill('2'); await page.locator('dialog [name=unit]').selectOption('kg'); await btn('Save price').tap(); assert.match(await potato.innerText(), /€2\.50[\s\S]*Lidl Kamppi/);
  assert.match(await page.locator('.totals').innerText(), /1 of \d+ items priced/); await page.locator('.totals').scrollIntoViewIfNeeded(); await shot('totals'); await page.evaluate(() => scrollTo(0, 0)); await shot('list-prices');
  await potato.locator('[data-price]').tap(); assert.equal(await page.locator('.prices li').count(), 2); await shot('price-compare'); await btn('Delete the price at K-Ruoka').tap(); assert.equal(await page.locator('.prices li').count(), 1); await btn('Close').tap();
  await go('#/recipe/sample-dill-salmon'); await page.locator('.cost', { hasText: '€0.31 per serving' }).waitFor(); assert.match(await page.locator('.cost').innerText(), /1 of 8 ingredients/); await go('#/discover');
});
await step('Import by caption (real parsing), draft survives a reload', async () => {
  await nav('import'); await btn('Read text').tap(); assert.match(await page.locator('#caption .error').innerText(), /Paste the text/);
  await page.locator('#caption textarea').fill('nice video!!'); await btn('Read text').tap(); assert.match(await page.locator('#caption .error').innerText(), /No ingredients/);
  await page.locator('#caption textarea').fill('Speedy prawn rice\n@testcook\nServes 2\n15 min\n\nIngredients:\n300 g peeled prawns\n1.5 dl basmati rice\n1 dl peas\n2 tbsp dragon sauce\n\nMethod:\n1. Cook the rice.\n2. Fry the prawns and peas.\n3. Mix with the sauce.');
  await page.locator('#caption input[type=url]').fill('https://youtube.com/shorts/xyz'); await btn('Read text').tap(); await h1('Check before saving');
  assert.equal(await page.locator('.ing-row').count(), 4); assert.equal(await page.locator('.step-row').count(), 3); assert.equal(await page.locator('[name=creator]').inputValue(), '@testcook');
  await page.locator('#estNote', { hasText: '3 of 4' }).waitFor(); assert.equal(await page.locator('input[name=diets]:checked').count(), 0);
  await page.locator('[name=title]').fill('Speedy prawn rice bowl'); await page.waitForTimeout(500); await page.reload(); assert.equal(await page.locator('[name=title]').inputValue(), 'Speedy prawn rice bowl');
  await btn('Save recipe').tap(); await h1('Speedy prawn rice bowl'); assert.equal(await page.locator('.eyebrow .badge').count(), 0); await btn('Back').tap();
});
await step('My recipes: grouping by cuisine, meal and diet, and search', async () => {
  await nav('mine'); const heads = async () => (await page.locator('.group h2').allInnerTexts()).map((x) => x.replace(/\s*\d+$/, ''));
  assert.deepEqual(await heads(), ['Finnish', 'American', 'Other']); await shot('mine');
  await btn('Meal').tap(); assert.deepEqual(await heads(), ['Dinner', 'No meal set']); await btn('Diet').tap(); assert.ok((await heads()).includes('Gluten-free'));
  await btn('Cuisine').tap(); const s = page.locator('.search input'), cards = () => page.locator('.card').count();
  await s.fill('stew'); assert.equal(await cards(), 1); await s.fill('lohi'); assert.equal(await cards(), 1); await s.fill('harbour'); assert.equal(await cards(), 1); await s.fill('testcook'); assert.equal(await cards(), 2); await s.fill('zzz'); await page.locator('.empty').waitFor(); await s.fill('');
});
await step('Add my own recipe by typing', async () => {
  await page.getByRole('link', { name: 'Add recipe' }).tap(); await shot('add', true); await page.locator('#type').tap(); await h1('New recipe');
  await btn('Save recipe').tap(); assert.match(await page.locator('[data-for=title]').innerText(), /title/);
  await page.locator('[name=title]').fill('Mum’s <b>oat</b> porridge'); await page.locator('[name=servings]').fill('2');
  const row = (i) => page.locator('.ing-row').nth(i);
  await row(0).locator('[name=amount]').fill('1,5'); await row(0).locator('[name=unit]').selectOption('dl'); await row(0).locator('[name=name]').fill('kaurahiutale'); await row(0).locator('.ing-info', { hasText: 'Dry goods' }).waitFor();
  await row(1).locator('[name=amount]').fill('4'); await row(1).locator('[name=unit]').selectOption('dl'); await row(1).locator('[name=name]').fill('milk');
  assert.ok(+await page.locator('[name=calories]').inputValue() > 100);
  await row(2).locator('[name=name]').fill('cardamom'); await row(2).locator('[name=nameFi]').fill('kardemumma'); await row(2).locator('[name=category]').selectOption('spices');
  await btn('Add ingredient').tap(); assert.equal(await page.locator('.ing-row').count(), 4); await btn('Remove').last().tap(); assert.equal(await page.locator('.ing-row').count(), 3);
  await page.locator('.step-row textarea').fill('Simmer for 5 minutes.'); await btn('Add step').tap(); await page.locator('.step-row textarea').last().fill('Serve warm.');
  await page.locator('input[name=mealTypes][value=breakfast]').tap(); await shot('editor', true);
  await btn('Save recipe').tap(); await h1('Mum’s <b>oat</b> porridge'); assert.match(await page.locator('#ings').innerText(), /kardemumma/); assert.match(await page.locator('#ings').innerText(), /1\.5 dl/);
});
await step('Edit and delete my own recipe', async () => {
  await page.getByRole('link', { name: 'Edit' }).tap(); await h1('Edit recipe'); await page.locator('[name=title]').fill('Oat porridge'); await btn('Save recipe').tap(); await h1('Oat porridge');
  await page.getByRole('link', { name: 'Edit' }).tap(); await btn('Delete').tap(); await h1('My recipes'); assert.equal(await page.locator('.card', { hasText: 'Oat porridge' }).count(), 0);
  await btn('Undo').tap(); await page.locator('.card', { hasText: 'Oat porridge' }).waitFor();
});
await step('Add my own recipe by pasting', async () => {
  await page.getByRole('link', { name: 'Add recipe' }).tap(); await page.locator('#paste textarea').fill('Egg toast\n2 eggs\n2 slices rye bread\n1. Fry the eggs.\n2. Put them on toast.'); await btn('Turn into a recipe').tap(); await h1('Check before saving'); await btn('Save recipe').tap(); await h1('Egg toast');
});
await step('Data is still there after closing and reopening', async () => {
  await btn('Back').tap(); const saved = await page.evaluate(async () => (await import('./src/store.js')).savedRecipes().length);
  await page.goto('about:blank'); await go('#/mine'); await h1('My recipes'); assert.equal(await page.evaluate(async () => (await import('./src/store.js')).savedRecipes().length), saved); assert.equal(saved, 10); assert.equal(await page.evaluate(async () => (await import('./src/store.js')).prices().length), 1);
  await nav('list'); assert.ok(await page.locator('.item').count() > 10);
});
const share = async (text, image) => page.evaluate(async ([text, image]) => {
  // What Android does: a form post to the share address, from outside the page.
  const f = document.createElement('form'); f.method = 'post'; f.enctype = 'multipart/form-data'; f.action = './share';
  const add = (name, type) => { const i = document.createElement('input'); i.name = name; i.type = type; f.append(i); return i; };
  add('text', 'text').value = text;
  if (image) { const d = new DataTransfer(); d.items.add(new File([Uint8Array.from(atob(image), (c) => c.charCodeAt(0))], 's.png', { type: 'image/png' })); add('images', 'file').files = d.files; }
  document.body.append(f); f.submit();
}, [text, image]);
await step('Sharing a link or a screenshot from another app', async () => {
  await go(''); await page.evaluate(() => navigator.serviceWorker.ready); await page.reload();
  await share('Look at this https://blog.example.com/card-pasta/ wow'); await h1('Check before saving'); assert.equal(await page.locator('[name=title]').inputValue(), 'Card pasta'); await btn('Back').tap(); await h1('Import a recipe'); await btn('Discard').tap();
  await share('', (await screenshot()).toString('base64')); await page.locator('#ocr', { hasText: 'Check the text' }).waitFor({ timeout: 40000 }); assert.match(await page.locator('#caption textarea').inputValue(), /300 g tofu/);
});
await step('Every control is big enough to tap, on small phones too', async () => {
  for (const w of [320, 360]) { await page.setViewportSize({ width: w, height: 700 }); for (const h of ['#/discover', '#/import', '#/mine', '#/add', '#/ai', '#/account', '#/list', '#/recipe/sample-dill-salmon']) {
    await go(h); await page.waitForTimeout(80); await fits(`${h} at ${w}`);
    const small = await page.$$eval('button, a, input:not([type=checkbox]):not([type=radio]), select', (els) => els.filter((e) => e.offsetParent && !e.closest('#toast')).map((e) => [e.getBoundingClientRect(), e.outerHTML.slice(0, 70)]).filter(([r]) => r.width && (r.height < 40 || r.width < 40)).map((x) => x[1])); assert.deepEqual(small, [], h); }
    if (w === 320) { await go('#/recipe/sample-turkey-meatballs'); await shot('small-recipe'); await go('#/discover'); await shot('small-discover'); } }
  await page.setViewportSize({ width: 390, height: 844 });
});
await step('Install requirements: manifest, icons, service worker', async () => {
  await go(''); await page.evaluate(() => navigator.serviceWorker.ready);
  const cdp = await ctx.newCDPSession(page); const m = await cdp.send('Page.getAppManifest'); assert.deepEqual(m.errors, []);
  const { installabilityErrors } = await cdp.send('Page.getInstallabilityErrors'); assert.deepEqual(installabilityErrors.filter((e) => e.errorId !== 'in-incognito'), []);
});
await step('Works with the server switched off', async () => {
  await page.reload(); server.closeAllConnections(); await new Promise((r) => server.close(r));
  await page.reload(); assert.equal(await count(), 12); await share('', (await screenshot()).toString('base64')); await page.locator('#ocr', { hasText: 'Check the text' }).waitFor({ timeout: 40000 }); await nav('mine'); assert.ok(await page.locator('.card').count() >= 8);
});
const real = problems.filter((p) => !/ERR_CONNECTION_REFUSED|ERR_FAILED|status of 40[04]|Offline mode/.test(p));
if (real.length) { failed++; console.log('Page errors:', [...new Set(real)]); }
await browser.close();
console.log(failed ? `${failed} FAILED` : 'ALL PASSED');
process.exit(failed ? 1 : 0);
