/** Drives the real app in Chromium on a phone-sized touch screen. Screenshots go to SHOTS (optional). */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { serve } from '../tools/serve.mjs';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT ?? 'playwright');
const PORT = 8099, URL0 = `http://localhost:${PORT}/kauha/`, SHOTS = process.env.SHOTS;
let server = await serve(PORT);
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (Linux; Android 15; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36' });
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
  await page.locator('.tries button').first().tap(); assert.equal(await count(), 2); await page.locator('.search input').fill('');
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
  await page.locator('#fshow').tap(); assert.equal(await count(), 2); await page.locator('#active .chip').first().tap(); await page.locator('#active .chip').first().tap(); assert.equal(await count(), 12);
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
await step('Import demo from TikTok, Instagram, YouTube and a website; edit then save', async () => {
  for (const [url, title, on] of [['https://www.tiktok.com/@cook/video/7311', 'Sticky gochujang', 'on TikTok'], ['https://www.instagram.com/reel/C9x/', 'Crispy halloumi', 'on Instagram'], ['https://youtube.com/shorts/a1B2', 'Burger bowl', 'on YouTube'], ['https://recipes.example.com/soup', 'Creamy salmon soup', 'on website']]) {
    await nav('import'); await page.locator('#link input').fill(url); await btn('Get recipe').tap(); await h1('Check before saving');
    await page.locator('.notice', { hasText: 'Demo result' }).waitFor(); assert.ok((await page.locator('[name=title]').inputValue()).startsWith(title));
    if (/Sticky/.test(title)) { await shot('review', true); await page.locator('[name=title]').fill('Sticky gochujang chicken, my way'); await page.locator('.ing-row [name=amount]').first().fill('800'); }
    await btn('Save recipe').tap(); await h1(title); assert.ok((await page.locator('.by').innerText()).includes(on)); assert.match(await page.locator('.by').innerText(), /Demo/); await page.locator('.eyebrow .badge.demo').waitFor();
    if (/Sticky/.test(title)) { assert.match(await page.locator('h1').innerText(), /my way/); assert.match(await page.locator('#ings').innerText(), /800 g/); await shot('imported'); }
    await ctx.route('**/*', (r) => (r.request().url().startsWith(URL0) ? r.continue() : r.fulfill({ body: 'original' })));
    const [pop] = await Promise.all([ctx.waitForEvent('page'), btn('Open original').tap()]); await pop.waitForLoadState(); assert.equal(pop.url(), url); await pop.close();
    await btn('Back').tap();
  }
});
await step('Import by caption (real parsing), draft survives a reload', async () => {
  await nav('import'); await btn('Read caption').tap(); assert.match(await page.locator('#caption .error').innerText(), /Paste the caption/);
  await page.locator('#caption textarea').fill('nice video!!'); await btn('Read caption').tap(); assert.match(await page.locator('#caption .error').innerText(), /No ingredients/);
  await page.locator('#caption textarea').fill('Speedy prawn rice\n@testcook\nServes 2\n15 min\n\nIngredients:\n300 g peeled prawns\n1.5 dl basmati rice\n1 dl peas\n2 tbsp dragon sauce\n\nMethod:\n1. Cook the rice.\n2. Fry the prawns and peas.\n3. Mix with the sauce.');
  await page.locator('#caption input').fill('https://youtube.com/shorts/xyz'); await btn('Read caption').tap(); await h1('Check before saving');
  assert.equal(await page.locator('.ing-row').count(), 4); assert.equal(await page.locator('.step-row').count(), 3); assert.equal(await page.locator('[name=creator]').inputValue(), '@testcook');
  await page.locator('#estNote', { hasText: '3 of 4' }).waitFor(); assert.equal(await page.locator('input[name=diets]:checked').count(), 0);
  await page.locator('[name=title]').fill('Speedy prawn rice bowl'); await page.waitForTimeout(500); await page.reload(); assert.equal(await page.locator('[name=title]').inputValue(), 'Speedy prawn rice bowl');
  await btn('Save recipe').tap(); await h1('Speedy prawn rice bowl'); assert.equal(await page.locator('.eyebrow .badge').count(), 0); await btn('Back').tap();
});
await step('My recipes: grouping by cuisine, meal and diet, and search', async () => {
  await nav('mine'); const heads = async () => (await page.locator('.group h2').allInnerTexts()).map((x) => x.replace(/\s*\d+$/, ''));
  assert.deepEqual(await heads(), ['Finnish', 'American', 'Korean', 'Mediterranean', 'Other']); await shot('mine');
  await btn('Meal').tap(); assert.deepEqual(await heads(), ['Lunch', 'Dinner', 'No meal set']); await btn('Diet').tap(); assert.ok((await heads()).includes('Gluten-free'));
  await btn('Cuisine').tap(); const s = page.locator('.search input'), cards = () => page.locator('.card').count();
  await s.fill('burger'); assert.equal(await cards(), 1); await s.fill('lohi'); assert.equal(await cards(), 2); await s.fill('harbour'); assert.equal(await cards(), 1); await s.fill('testcook'); assert.equal(await cards(), 1); await s.fill('zzz'); await page.locator('.empty').waitFor(); await s.fill('');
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
  await page.goto('about:blank'); await go('#/mine'); await h1('My recipes'); assert.equal(await page.evaluate(async () => (await import('./src/store.js')).savedRecipes().length), saved); assert.equal(saved, 8);
  await nav('list'); assert.ok(await page.locator('.item').count() > 10);
});
await step('Sharing from another app fills the import link', async () => {
  await go('?title=Reel&text=' + encodeURIComponent('Look at this https://www.instagram.com/reel/Zz9/')); await h1('Import a recipe'); assert.equal(await page.locator('#link input').inputValue(), 'https://www.instagram.com/reel/Zz9/');
});
await step('Every control is big enough to tap, on small phones too', async () => {
  for (const w of [320, 360]) { await page.setViewportSize({ width: w, height: 700 }); for (const h of ['#/discover', '#/import', '#/mine', '#/add', '#/list', '#/recipe/sample-dill-salmon']) {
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
  await page.reload(); assert.equal(await count(), 12); await go('?text=https%3A%2F%2Fyoutube.com%2Fshorts%2Fq'); await h1('Import a recipe'); await nav('mine'); assert.ok(await page.locator('.card').count() >= 8);
});
const real = problems.filter((p) => !/ERR_CONNECTION_REFUSED|Offline mode/.test(p));
if (real.length) { failed++; console.log('Page errors:', [...new Set(real)]); }
await browser.close();
console.log(failed ? `${failed} FAILED` : 'ALL PASSED');
process.exit(failed ? 1 : 0);
