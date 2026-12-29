/**
 * Every feature on a phone-sized touch screen, in the browser build of the app (npm run test:screens).
 * Websites, Supabase and the AI are stand-ins; the app's own search function runs for real.
 * Not covered here, because a browser can't: reading pictures, sharing from other apps, and encrypted storage.
 */
import { SAMPLES } from '../src/data/samples.js';
import { OPEN_RECIPES } from '../src/data/open-recipes.js';
import { emptyFilters, searchRecipes } from '../src/lib/search.js';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { handle } from '../supabase/functions/ai-search/handler.js';
import { handle as cook } from '../supabase/functions/ai-cook/handler.js';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT ?? 'playwright');
const PORT = Number(process.env.PORT) || 8097, URL0 = `http://localhost:${PORT}`, SHOTS = process.env.SHOTS, ROOT = new URL('../dist-web', import.meta.url).pathname;
const TYPES = { js: 'text/javascript', html: 'text/html', ttf: 'font/ttf', png: 'image/png' };
const server = createServer((q, r) => {
  let f = ROOT + decodeURIComponent(q.url.split('?')[0]);
  if (f.includes('..') || !existsSync(f) || statSync(f).isDirectory()) f = `${ROOT}/index.html`;
  r.writeHead(200, { 'content-type': TYPES[f.split('.').pop()] ?? 'application/octet-stream' }).end(readFileSync(f));
}).listen(PORT);

const step1 = (text) => ({ uid: 1, name: '', text: `<p>${text}</p>`, image: 0 });
const POSTS = {
  'plugin-stew': [{ title: { rendered: 'Blog post' }, content: { rendered: '<div class="wprm-recipe-container" id="wprm-recipe-container-77"></div>' }, _embedded: { author: [{ name: 'Test Blogger' }] } }],
  'card-pasta': [{ title: { rendered: 'Card pasta' }, content: { rendered: '<div class="tasty-recipes"><h2 class="tasty-recipes-title">Card pasta</h2><a class="tasty-recipes-author-name">Tess T</a><span class="tasty-recipes-yield">4 servings</span><span class="tasty-recipes-total-time">1 hour 10 minutes</span><div class="tasty-recipes-ingredients"><ul><li>12 ounces penne</li><li>2 cups marinara sauce</li></ul></div><div class="tasty-recipe-instructions"><ol><li>Boil the pasta.</li><li>Stir in the sauce.</li></ol></div></div>' } }],
};
const WPRM = { recipe: { name: 'Plugin &amp; stew', author_name: '', servings: '6', total_time: '120', ingredients: [{ ingredients: [{ amount: '1 ½', unit: 'lb.', name: 'boneless chicken thighs', notes: 'trimmed, $6.10' }, { amount: '28', unit: 'oz. can', name: 'crushed tomatoes', notes: '' }] }], instructions: [{ instructions: [step1('Heat the oven to 400°F.'), step1('Bake for <strong>40</strong> minutes.')] }], nutrition: { calories: 465, protein: 35, carbohydrates: 23, fat: 21 }, tags: { course: [{ name: 'Main Course' }], cuisine: [{ name: 'American' }] } } };
const PAGE = '<html><head><script type="application/ld+json">{"@type":"Recipe","name":"Page soup","recipeYield":4,"recipeIngredient":["1 kg potatoes","2 leeks"],"recipeInstructions":"Boil. Blend."}</script></head></html>';

const user = { id: 'u1', email: 'cook@example.com' };
const db = { member: null, library: [], refreshes: 0, token: 'access-1', deleted: false, down: false, verdict: null };
const grant = () => ({ access_token: db.token, refresh_token: 'r', expires_in: 3600, user });
const asked = [];
/** Stands in for Supabase and Google when the search function calls them. */
const behind = async (url, o) => {
  const json = (b, status = 200) => new Response(JSON.stringify(b), { status });
  if (url.endsWith('/auth/v1/user')) return o.headers.authorization === `Bearer ${db.token}` ? json(user) : json({}, 401);
  if (url.includes('/rpc/use_ai_search')) return json(db.verdict ?? (db.member?.plan === 'plus' ? 'ok' : 'plan'));
  if (url.includes('/library_recipes')) return json(db.library);
  const { contents: [{ parts: [{ text }] }] } = JSON.parse(o.body); asked.push(text);
  const rows = text.split('\n').filter((l) => l.startsWith('{')).map((l) => JSON.parse(l));
  const results = /nothing/.test(text.split('Request:')[1]) ? [] : rows.filter((r) => r.ingredients.some((i) => /tofu/i.test(i))).map((r) => ({ n: r.n, reason: 'Tofu <b>and</b> ready in one pan' }));
  return json({ candidates: [{ content: { parts: [{ text: JSON.stringify({ results }) }] } }] });
};

/** Stands in for the AI behind the plan, smart import and swaps. */
const ai = { answer: null, asked: [] };
const behindCook = async (url, o) => {
  if (!url.includes('generativelanguage')) return behind(url, o);
  const input = JSON.parse(o.body).contents[0].parts[0].text; ai.asked.push(input);
  return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(ai.answer(input)) }] } }] }));
};

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const opened = [];
await ctx.route((u) => u.port !== String(PORT), async (route) => {
  const req = route.request(), u = new URL(req.url());
  const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*, authorization, apikey, content-type, prefer, accept', 'access-control-allow-methods': '*' };
  const json = (b, status = 200) => route.fulfill({ status, headers, contentType: 'application/json', body: JSON.stringify(b) });
  if (req.isNavigationRequest()) { opened.push(u.href); return route.fulfill({ body: 'original' }); }
  if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
  if (u.pathname.endsWith('/wp/v2/posts') && u.hostname === 'blog.example.com') return json(POSTS[u.searchParams.get('slug')] ?? []);
  if (u.pathname.endsWith('/wprm_recipe/77')) return json(WPRM);
  if (u.hostname === 'site.example.com' && u.pathname === '/soup') return route.fulfill({ headers, contentType: 'text/html', body: PAGE });
  if (u.pathname === '/closed') return route.fulfill({ status: 403, headers, contentType: 'text/html', body: 'no' });
  if (u.pathname === '/oembed') return json({ title: 'Crispy tofu bowl', author_name: 'Tofu Tester' });
  if (!u.hostname.endsWith('.supabase.co') || db.down) return route.abort();
  const body = req.postData() ? req.postDataJSON() : null, auth = req.headers().authorization;
  if (u.pathname === '/auth/v1/otp') { assert.equal(u.searchParams.get('redirect_to').includes('account'), true); return body.email === 'stranger@example.com' ? json({ error_code: 'email_address_not_authorized' }, 400) : json({}); }
  if (u.pathname === '/auth/v1/verify') return body.token === '123456' && body.email === user.email ? json(grant()) : json({ error_code: 'otp_expired' }, 403);
  if (u.pathname === '/auth/v1/token') { db.refreshes++; db.token = `access-${db.refreshes + 1}`; return json(grant()); }
  if (u.pathname === '/auth/v1/user') return auth === `Bearer ${db.token}` ? json(user) : json({}, 401);
  if (u.pathname === '/auth/v1/logout') return route.fulfill({ status: 204, headers });
  if (u.pathname === '/rest/v1/memberships') return json(db.member ? [db.member] : []);
  if (u.pathname === '/rest/v1/rpc/delete_my_account') { db.deleted = true; return route.fulfill({ status: 204, headers }); }
  if (u.pathname === '/rest/v1/library_recipes' && req.method() === 'POST') { assert.match(body.id, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/); db.library.unshift({ id: body.id, data: body.data }); return route.fulfill({ status: 201, headers }); }
  if (u.pathname === '/rest/v1/library_recipes') return json(db.library);
  if (u.pathname === '/functions/v1/ai-search') {
    const res = await handle(new Request(u, { method: 'POST', headers: { authorization: auth }, body: req.postData() }), { url: 'https://db', publicKey: 'p', secretKey: 's', aiKey: 'k', origin: '*' }, behind);
    return route.fulfill({ status: res.status, headers, contentType: 'application/json', body: await res.text() });
  }
  if (u.pathname === '/functions/v1/ai-cook') {
    const res = await cook(new Request(u, { method: 'POST', headers: { authorization: auth }, body: req.postData() }), { url: 'https://db', publicKey: 'p', secretKey: 's', aiKey: 'k', origin: '*' }, behindCook);
    return route.fulfill({ status: res.status, headers, contentType: 'application/json', body: await res.text() });
  }
  return route.abort();
});
const page = await ctx.newPage(); page.setDefaultTimeout(5000);
const problems = [];
page.on('pageerror', (e) => problems.push(e.message));
page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) problems.push(m.text()); });

const shot = async (n) => { if (SHOTS) { await page.waitForTimeout(250); await page.screenshot({ path: `${SHOTS}/${n}.png` }); } };
const go = async (p = '/') => { await page.goto('about:blank'); await page.goto(URL0 + p); await page.getByRole('heading').first().waitFor(); };
const id = (n) => page.locator(`[data-testid="${n}"]:visible`);
const btn = (name) => page.getByRole('button', { name, exact: true });
const tab = async (n) => { await page.getByRole('tab', { name: new RegExp(`^${n}`) }).or(page.getByRole('link', { name: new RegExp(`^${n}`) })).first().tap(); };
const h = (name) => page.getByRole('heading', { name, exact: false }).first().waitFor();
const field = (name) => page.getByRole('textbox', { name, exact: true });
const says = (x) => page.locator(':visible', { hasText: x }).last().waitFor();
const count = async (n) => { await page.waitForFunction((want) => [...document.querySelectorAll('[data-testid=count]')].some((e) => e.offsetParent && parseInt(e.textContent, 10) === want), n).catch(() => {}); assert.equal(parseInt(await id('count').innerText(), 10), n); };
const card = (x) => id('card').filter({ hasText: x });
const pick = async (label, option) => { await page.getByRole('button', { name: label }).tap(); await page.getByRole('menuitem', { name: option, exact: true }).tap(); };
let failed = 0;
const only = process.env.ONLY && new RegExp(process.env.ONLY);
const step = async (name, fn) => {
  if (only && !only.test(name)) return;
  try {
    await fn();
    assert.deepEqual(await page.evaluate(() => [document.documentElement.scrollWidth <= innerWidth, [...document.querySelectorAll('div')].some((e) => e.offsetParent && e.scrollHeight > e.clientHeight + 1 && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflowX === 'hidden' && getComputedStyle(e).overflowY === 'auto')]), [true, false], 'too wide');
    console.log(`ok   ${name}`);
  } catch (e) { failed++; console.log(`FAIL ${name}\n     ${String(e.message).split('\n').slice(0, 9).join('\n     ')}`); await shot(`fail-${failed}`).catch(() => {}); }
};

const EVERY = [...OPEN_RECIPES, ...SAMPLES], ALL = EVERY.length, howMany = (f, q = '') => searchRecipes(EVERY, q, { ...emptyFilters(), ...f }).results.length;
await step('Discover: cards, typed search, chips', async () => {
  await go(); await count(ALL); const c = await id('card').first().innerText(); assert.match(c, /g protein/); assert.match(c, /kcal · \d+ min/); await shot('discover');
  const search = field('Search recipes');
  await search.fill('high protein breakfast under 500 calories'); await count(howMany({}, 'high protein breakfast under 500 calories')); await shot('search'); await btn('Remove Breakfast').tap(); assert.ok(parseInt(await id('count').innerText(), 10) > 2);
  await search.fill('unicorn steak'); await says('No recipes match'); await btn('Clear search and filters').tap(); await count(ALL);
});
await step('Discover: tap meals and foods', async () => {
  await btn('Breakfast').tap(); await count(howMany({ meals: ['breakfast'] })); await btn('Dessert').tap(); await count(howMany({ meals: ['breakfast', 'dessert'] })); await btn('All').tap(); await count(ALL);
  await id('food-chicken').tap(); await count(howMany({ foods: ['chicken'] })); await id('food-fish').tap(); await count(howMany({ foods: ['chicken', 'fish'] })); await shot('foods'); assert.equal(await id('food-fish').getAttribute('aria-pressed'), 'true');
  const both = howMany({ foods: ['chicken', 'fish'], meals: ['lunch'] }); await btn('Lunch').tap(); await count(both); await id('card').first().tap(); await h('Ingredients'); await btn('Back').tap(); await count(both); await btn('All').tap(); await id('food-chicken').tap(); await id('food-fish').tap(); await count(ALL);
  for (const f of ['egg', 'dairy', 'tofu', 'beans', 'rice']) { await id(`food-${f}`).tap(); assert.ok(parseInt(await id('count').innerText(), 10) < ALL); await id(`food-${f}`).tap(); await count(ALL); }
});
await step('Discover: every filter, and sorting', async () => {
  for (const [name, role, f] of [['30 g', 'radio', { minProtein: 30 }], ['50 g', 'radio', { minProtein: 50 }], ['400 kcal', 'radio', { maxCalories: 400 }], ['10 min', 'radio', { maxTime: 10 }], ['Dessert', 'checkbox', { meals: ['dessert'] }], ['Finnish', 'checkbox', { cuisines: ['finnish'] }], ['Vegan', 'checkbox', { diets: ['vegan'] }]]) {
    await page.getByRole('button', { name: /^Filters/ }).tap(); const want = howMany(f); await page.getByRole(role, { name, exact: true }).tap(); assert.match(await id('show').innerText(), new RegExp(`Show ${want} `)); await id('show').tap(); await count(want);
    await page.getByRole('button', { name: /^Filters/ }).tap(); await btn('Clear all').tap(); await id('show').tap(); await count(ALL);
  }
  await page.getByRole('button', { name: /^Filters/ }).tap(); await field('Includes ingredient').fill('kananmuna'); await btn('Add').tap(); await shot('filters'); await id('show').tap(); await btn('Remove With kananmuna').or(btn('Remove kananmuna')).first().tap(); await count(ALL);
  const read = async (re) => (await id('card').allInnerTexts()).slice(0, 4).map((x) => +x.match(re)[1]);
  await pick(/^Sort by/, 'Fewest calories'); let v = await read(/(\d+) kcal/); assert.deepEqual(v, [...v].sort((a, b) => a - b)); await pick(/^Sort by/, 'Quickest'); v = await read(/(\d+) min/); assert.deepEqual(v, [...v].sort((a, b) => a - b)); await pick(/^Sort by/, 'Most protein');
});
await step('Recipe page: nutrition, servings, units, save, list', async () => {
  await card('Oven salmon').scrollIntoViewIfNeeded().catch(() => {}); await go('/recipe/sample-dill-salmon'); await h('Oven salmon'); await shot('recipe');
  assert.match(await id('fact-protein').innerText(), /49/); assert.match(await id('ingredients').innerText(), /350 g[\s\S]*lohi/);
  await btn('More servings').tap(); await btn('More servings').tap(); assert.match(await id('servings').innerText(), /4/); assert.match(await id('ingredients').innerText(), /700 g/); await btn('US').tap(); assert.match(await id('ingredients').innerText(), /lb/); await btn('Metric').tap();
  const first = id('step').first(); await first.tap(); assert.equal(await first.getAttribute('aria-checked'), 'true'); await first.tap(); assert.equal(await first.getAttribute('aria-checked'), 'false');
  assert.equal(await btn('Open original').count(), 0, 'a sample has no original'); await btn('Save').tap(); await says('Saved to My recipes'); await btn('Saved').tap(); await btn('Undo').tap(); await btn('Saved').waitFor();
  await btn('Add to shopping list').tap(); await btn('Add to shopping list').waitFor({ state: 'detached' }); await btn('Added. View shopping list').tap(); await h('Shopping list'); assert.match(await id('item').filter({ hasText: 'potato' }).innerText(), /1 kg/);
});
await step('Shopping list: add, combine, tick, edit, undo, prices', async () => {
  const n = await id('item').count(); await field('Add an item').fill('500 g perunaa'); await btn('Add').tap(); await says('Combined with'); assert.equal(await id('item').count(), n); assert.match(await id('item').filter({ hasText: 'potato' }).innerText(), /1\.5 kg/);
  await field('Add an item').fill('2 dl milk'); await field('Add an item').press('Enter'); assert.equal(await id('item').count(), n + 1); await page.getByRole('checkbox', { name: /milk/ }).tap(); await says('In the basket'); await btn('Remove ticked').tap(); assert.equal(await id('item').count(), n); await btn('Undo').tap(); assert.equal(await id('item').count(), n + 1);
  await btn('Prices for salmon').or(page.getByRole('button', { name: /^Prices for salmon/ })).first().tap(); await btn('Save price').tap(); await says('Type the price'); await field('Price (€)').fill('9,95'); await field('Pack size').fill('400'); await shot('prices'); await btn('Save price').tap(); await says('Price saved');
  assert.match(await id('item').filter({ hasText: /salmon/i }).innerText(), /19\.90/); assert.match(await id('cheapest').innerText(), /Cheapest store[\s\S]*Plus/); await shot('list');
  await page.getByRole('button', { name: /^Edit potato/ }).tap(); await field('Amount').fill('abc'); await btn('Save').tap(); await says('Use a number'); await field('Amount').fill('2'); await pick(/^Unit/, 'kg'); await btn('Save').last().tap(); await says('2 kg');
  await page.getByRole('button', { name: /^Edit potato/ }).tap(); await btn('Delete').tap(); await says('deleted'); await go('/recipe/sample-dill-salmon'); await says('per serving'); await go('/list'); assert.equal(await id('item').count(), n);
});
const importing = async (link) => { await go('/import'); await field('Recipe link').fill(link); await btn('Get recipe').tap(); };
await step('Import: recipe sites with and without WordPress', async () => {
  await importing('https://blog.example.com/plugin-stew/'); await h('Check before saving'); assert.equal(await field('Title').inputValue(), 'Plugin & stew'); assert.equal(await field('Calories (kcal)').inputValue(), '465'); assert.equal(await id('ingredient').count(), 2); await shot('review'); await btn('Save recipe').tap(); await h('Plugin & stew');
  await importing('https://blog.example.com/card-pasta/'); await h('Check before saving'); assert.equal(await field('Minutes').inputValue(), '70'); await btn('Back').tap(); await says('Card pasta'); await btn('Discard').tap(); await says('Recipe discarded');
  await importing('https://site.example.com/soup'); await h('Check before saving'); assert.equal(await field('Title').inputValue(), 'Page soup'); await btn('Save recipe').tap(); await h('Page soup');
  await importing('https://site.example.com/closed'); await says('doesn’t let the app read'); await importing('https://nowhere.example.com/x'); await says('Couldn’t reach this site'); await importing('hello'); await says('doesn’t look like a link');
});
await step('Import: YouTube, TikTok and Instagram', async () => {
  await importing('https://youtu.be/abc12345678'); await says('Tofu Tester'); await btn('Turn into a recipe').tap(); await says('Paste the text first'); await field('Caption or recipe text').fill('200 g tofu\n1 dl rice\n1. Fry the tofu.'); await btn('Turn into a recipe').tap(); await h('Check before saving'); assert.equal(await field('Title').inputValue(), 'Crispy tofu bowl'); assert.equal(await id('ingredient').count(), 2); await btn('Save recipe').tap(); await h('Crispy tofu bowl');
  await go('/import'); assert.equal(await page.getByText('YouTube settings').count(), 0);
  await importing('https://www.tiktok.com/@cook/video/7'); await says('take a screenshot'); await shot('tiktok'); await importing('https://www.instagram.com/reel/abc/'); await says('Instagram doesn’t'); await btn('Choose screenshots').waitFor();
});
await step('My recipes: type one in, validate, edit, delete, group and search', async () => {
  await go('/mine'); await btn('Add recipe').tap(); await btn('Type it in').tap(); await h('New recipe'); await btn('Save recipe').tap(); await says('Give the recipe a title'); await field('Title').fill('Mum’s <b>oat</b> porridge');
  const row = (i) => id('ingredient').nth(i); await row(0).getByLabel('Amount').fill('1/3'); await pick(/^Unit: pcs/, 'dl').catch(async () => { await row(0).getByRole('button', { name: /^Unit/ }).tap(); await page.getByRole('menuitem', { name: 'dl', exact: true }).tap(); }); await row(0).getByLabel('Ingredient').fill('kaurahiutale'); assert.match(await row(0).innerText(), /Dry goods/);
  await row(1).getByLabel('Amount').fill('x'); await row(1).getByLabel('Ingredient').fill('cardamom'); await field('Step 1').fill('Simmer.'); await btn('Save recipe').tap(); await says('Use a number'); await row(1).getByLabel('Amount').fill(''); const meal = page.getByRole('checkbox', { name: 'Breakfast' }); await meal.tap(); await page.waitForTimeout(300); assert.equal(await meal.getAttribute('aria-checked'), 'true'); await btn('Save recipe').tap(); await h('Mum’s <b>oat</b> porridge'); assert.match(await id('ingredients').innerText(), /33 ml/);
  await btn('Edit').tap(); await h('Edit recipe'); await field('Title').fill('Oat porridge'); await btn('Save recipe').tap(); await h('Oat porridge'); await btn('Edit').tap(); await btn('Delete').tap(); await h('My recipes'); await says('Recipe deleted'); assert.equal(await card('Oat porridge').count(), 0); await btn('Undo').tap(); await card('Oat porridge').waitFor();
  await btn('Meal').tap(); await h('Breakfast'); await shot('mine'); await field('Search my recipes').or(page.getByRole('textbox')).first().fill('porridge'); assert.equal(await id('card').count(), 1);
  await btn('Add recipe').tap(); await field('Recipe text').fill('Egg toast\n2 eggs\n2 slices rye bread\n1. Fry the eggs.'); await btn('Turn into a recipe').tap(); await btn('Save recipe').tap(); await h('Egg toast'); await go('/mine'); await card('Egg toast').waitFor();
});
await step('Nothing gets lost: leaving the editor, own recipes, blank forms', async () => {
  await go('/mine'); await btn('Add recipe').tap(); await btn('Type it in').tap(); await h('New recipe'); await btn('Back').tap(); await h('My recipes'); await tab('Import'); await h('Import a recipe'); assert.equal(await btn('Continue editing').count(), 0, 'a blank form is not a draft');
  await tab('My recipes'); await btn('Add recipe').tap(); await btn('Type it in').tap(); await field('Title').fill('Half done soup'); await btn('Back').tap(); await tab('Import'); await says('Half done soup'); await btn('Continue editing').tap(); assert.equal(await field('Title').inputValue(), 'Half done soup'); await btn('Back').tap(); await btn('Discard').tap();
  await go('/mine'); await card('Crispy tofu bowl').first().tap(); await btn('Edit').waitFor(); assert.equal(await btn('Saved').count(), 0, 'one tap must not delete the only copy'); await btn('Play video').waitFor(); assert.equal(await btn('Open original').count(), 0);
  await btn('Edit').tap(); await h('Edit recipe'); await btn('Back').tap(); await h('Crispy tofu bowl'); await btn('Edit').tap(); await field('Title').fill('Changed'); await btn('Back').tap(); await says('Leave without saving?'); await shot('leave'); await btn('Keep editing').tap(); assert.equal(await field('Title').inputValue(), 'Changed'); await btn('Back').tap(); await btn('Leave').tap(); await h('Crispy tofu bowl');
  await btn('Edit').tap(); await field('Servings').fill('6'); await btn('Save recipe').tap(); await btn('Edit').waitFor(); assert.match(await id('servings').innerText(), /6/); await btn('Edit').tap(); await field('Servings').fill('2'); await btn('Save recipe').tap(); await btn('Edit').waitFor();
});
const searchAi = async (q) => { await field('What do you want to eat?').fill(q); await btn('Find recipes').tap(); };
await step('Plus: locked, sign in with a code, unlocked', async () => {
  await go('/ai'); await says('Sign in to use it'); await btn('Sign in').tap(); await btn('Email me').tap(); await says('full email'); await field('Email').fill('stranger@example.com'); await btn('Email me').tap(); await says('can’t sign in yet');
  await field('Email').fill('cook@example.com'); await btn('Email me').tap(); await says('We emailed cook@example.com'); await btn('Send a new email').tap(); await says('We sent a new email'); await field('Code from the email').fill('000000'); await btn('Sign in').last().tap(); await says('wrong or too old'); await field('Code from the email').fill('123456'); await btn('Sign in').last().tap(); await says('Signed in as'); assert.match(await id('plan').innerText(), /Free/);
  await go('/ai'); await says('isn’t on sale yet'); db.member = { plan: 'plus', ends_at: '2020-01-01T00:00:00Z' }; await go('/ai'); await says('isn’t on sale yet'); db.member = { plan: 'plus', ends_at: null, editor: false }; await go('/ai'); await field('What do you want to eat?').waitFor();
});
await step('Plus: AI answers with reasons; limits and failures', async () => {
  await searchAi('cosy tofu dinner'); await says('Tofu <b>and</b> ready'); assert.ok(!asked[0].includes('golden on every side')); await shot('ai-results'); await card('Red lentil').first().tap(); await h('Ingredients'); await btn('Back').tap(); await says('Tofu <b>and</b> ready');
  await searchAi('nothing'); await says('Nothing in the library fits'); db.verdict = 'limit'; await searchAi('tofu'); await says('tomorrow'); db.verdict = null; db.down = true; await searchAi('tofu'); await says('Couldn’t connect'); db.down = false;
  await page.evaluate(() => { const s = JSON.parse(localStorage.session); localStorage.session = JSON.stringify({ ...s, until: 0 }); }); const old = db.refreshes; await go('/ai'); await searchAi('tofu'); await says('Tofu <b>and</b>'); assert.equal(db.refreshes, old + 1);
});
await step('Plus: only an editor adds to the shared library', async () => {
  await go('/mine'); await card('Crispy tofu bowl').first().tap(); await h('Crispy tofu bowl'); assert.equal(await btn('Add to the shared library').count(), 0); db.member.editor = true; await go('/account'); await page.waitForTimeout(300); await go('/mine'); await card('Crispy tofu bowl').first().tap(); await btn('Add to the shared library').tap(); await says('Everyone can now find');
  await go(); await count(ALL + 1); await id('food-tofu').tap(); await count(howMany({ foods: ['tofu'] }) + 1); await field('Search recipes').fill('crispy tofu bowl'); await card('Crispy tofu bowl').tap(); await h('Ingredients'); assert.equal(await btn('Edit').count(), 0); db.library.unshift({ id: 'late', data: { title: 'Late tofu ramen', ingredients: [{ name: 'tofu', catalogueId: 'tofu', amount: 200, unit: 'g' }] } }); await go('/ai'); await searchAi('tofu'); await card('Late tofu ramen').first().waitFor();
});
await step('Account: sign out, email link, delete', async () => {
  await go('/account'); await btn('Sign out').tap(); await field('Email').waitFor(); const link = `/account#access_token=${db.token}&refresh_token=r&expires_in=3600`; await go(link); await says('asked for on another phone'); assert.equal(await id('plan').count(), 0);
  await field('Email').fill('cook@example.com'); await btn('Email me').tap(); await says('We emailed'); await go(link); await id('plan').waitFor(); await btn('Delete account').tap(); await id('delete-yes').tap(); await field('Email').waitFor(); assert.ok(db.deleted); await go('/mine'); await card('Egg toast').waitFor();
});
await step('Mistakes: double taps, unknown links, undo on the list', async () => {
  await go('/list'); const n = await id('item').count(); await go('/recipe/sample-chicken-skewers'); const b = await btn('Add to shopping list').boundingBox(); await page.touchscreen.tap(b.x + 60, b.y + 20); await btn('Undo').tap(); await btn('Add to shopping list').waitFor(); await go('/list'); assert.equal(await id('item').count(), n);
  await go('/nowhere'); await h('What are you cooking?');
});
const asMember = async () => { db.member = { plan: 'plus', ends_at: null, editor: false }; await go(); await page.evaluate((access) => { localStorage.access = access; localStorage.session = JSON.stringify({ refresh: 'r', until: Date.now() + 3.6e6, email: 'cook@example.com' }); }, db.token); await go('/account'); await page.waitForTimeout(300); };
await step('Plus tools are locked without Plus', async () => {
  await go('/plan'); await says('part of Plus'); await says('An example day'); await shot('plan-example'); assert.equal(await btn('Plan my week').count(), 0); await go('/swap/sample-dill-salmon'); await says('part of Plus'); assert.equal(await btn('Find swaps').count(), 0);
  await go('/import'); await btn('Clean up with AI').tap(); await h('Munchlore Plus'); await says('Ingredient swaps'); await shot('plus'); await btn('Sign in').tap(); await h('Account');
});
await step('Plus: plan a week, change it, and fill the shopping list', async () => {
  await asMember(); await go(); await page.getByRole('link', { name: /^Meal plan/ }).tap(); await h('Weekly meal plan');
  await field('Calories a day').fill('99'); await btn('Plan my week').tap(); await says('from 1000 to 6000'); await field('Calories a day').fill('2000'); await field('Protein a day (g)').fill('140'); await page.getByRole('checkbox', { name: 'Snack' }).tap(); await btn('More people').tap(); assert.match(await id('people').innerText(), /2 people/); await field('Anything else? (optional)').fill('no fish on day 1'); await shot('plan-setup');
  // The AI leaves day 7 out and names one recipe that doesn't exist. The app has to fill both in.
  ai.answer = (input) => { const rows = input.split('\n').filter((l) => l.startsWith('{')).map((l) => JSON.parse(l)); const of = (m) => rows.filter((r) => r.meals.includes(m)); return { picks: [1, 2, 3, 4, 5, 6].flatMap((day) => ['breakfast', 'lunch', 'dinner', 'snack'].map((meal) => ({ day, meal, n: day === 3 && meal === 'dinner' ? 999 : of(meal)[day % of(meal).length].n }))) }; };
  await btn('Plan my week').tap(); await btn('Add the week to my shopping list').waitFor(); assert.match(ai.asked.at(-1), /no fish on day 1/); assert.equal(await id('day').count(), 7); assert.equal(await id('meal').count(), 28); await shot('plan-week');
  const kcal = (await id('day-total').allInnerTexts()).map((x) => +x.match(/([\d,]+) kcal/)[1].replace(',', '')); assert.ok(kcal.every((n) => Math.abs(n - 2000) < 300), String(kcal));
  await page.getByRole('button', { name: /^Change / }).first().tap(); await shot('plan-change'); const other = id('other').first(), name = (await other.innerText()).split('\n')[0]; await other.tap(); await page.waitForTimeout(400); assert.ok((await id('meal').first().innerText()).includes(name));
  const firstTotal = await id('day-total').first().innerText(); await page.getByRole('button', { name: /^Change / }).nth(1).tap(); await page.locator('[role=radio][aria-checked=false]:visible', { hasText: /^(2|½)$/ }).last().tap(); await btn('Close').last().tap(); await page.waitForTimeout(400); assert.notEqual(await id('day-total').first().innerText(), firstTotal);
  await page.getByRole('button', { name: /^Change / }).first().tap(); await btn('Remove meal').tap(); await says('Meal removed'); assert.equal(await id('meal').count(), 27); await btn('Undo').tap(); await page.waitForTimeout(100); assert.equal(await id('meal').count(), 28);
  await go('/list'); const before = await id('item').count(); await go('/plan'); await btn('Add the week to my shopping list').tap(); await btn('Added. View shopping list').waitFor(); await btn('Undo').tap(); await btn('Add the week to my shopping list').tap(); await btn('Added. View shopping list').tap(); await h('Shopping list'); assert.ok(await id('item').count() > before + 10);
  await go('/plan'); await page.getByRole('button', { name: /^Change / }).nth(2).tap(); await id('other').nth(3).tap(); await btn('Add what changed to my list').tap(); await btn('Added. View shopping list').waitFor(); await says('Food for the meals you took out');
  await go('/plan'); await btn('New plan').tap(); assert.equal(await field('Calories a day').inputValue(), '2000'); db.verdict = 'limit'; await btn('Plan my week').tap(); await says('Try again tomorrow'); db.verdict = null; await btn('Keep the plan I have').tap(); assert.equal(await id('day').count(), 7);
});
await step('Plus: smart import cleans up messy text', async () => {
  const messy = 'POV u found THE bowl 🤤🤤 follow 4 more\nso its like 2 chicken breasts (300g ish) + a cup of rice n some soy sauce!!\nfry it. rice. done lol #fyp';
  ai.answer = (input) => { assert.ok(input.includes('2 chicken breasts')); return { title: 'Chicken rice bowl', creator: '', servings: null, minutes: null, cuisine: 'other', meals: ['dinner'], kcal: null, protein_g: null, carbs_g: null, fat_g: null, ingredients: [{ name: 'chicken breast', food: 'chicken breast', amount: 300, unit: 'g', note: '' }, { name: 'rice', food: 'rice', amount: 1, unit: 'cup', note: '' }, { name: 'soy sauce', food: 'soy sauce', amount: null, unit: 'pcs', note: '' }], steps: ['Fry the chicken.', 'Cook the rice.'] }; };
  await go('/import'); await btn('Clean up with AI').tap(); await says('Paste the text first'); await field('Caption or recipe text').fill(messy); await field('Link to the original (optional)').fill('https://www.tiktok.com/@cook/video/7'); await shot('smart-import'); await btn('Clean up with AI').tap(); await h('Check before saving');
  assert.equal(await field('Title').inputValue(), 'Chicken rice bowl'); assert.equal(await id('ingredient').count(), 3); assert.notEqual(await field('Protein (g)').inputValue(), ''); await shot('smart-import-result'); await btn('Save recipe').tap(); await h('Chicken rice bowl'); await btn('Watch on TikTok').waitFor(); assert.equal(await btn('Open original').count(), 0);
  ai.answer = () => ({ title: '', ingredients: [], steps: [] }); await go('/import'); await field('Caption or recipe text').fill('nice weather'); await btn('Clean up with AI').tap(); await says('No ingredients or steps found');
  ai.answer = () => { throw new Error('AI down'); }; await go('/add'); await field('Recipe text').fill('2 eggs\n1. Boil.'); await btn('Clean up with AI').tap(); await says('AI didn’t answer'); await btn('Turn into a recipe').tap(); await h('Check before saving'); await btn('Back').tap(); await go('/import'); await btn('Discard').tap();
});
await step('Plus: ingredient swaps make a new recipe', async () => {
  const find = async (goal) => { await page.getByRole('radio', { name: goal }).tap(); await btn('Find swaps').tap(); };
  ai.answer = (input) => { assert.match(input, /salmon/); return { swaps: [{ n: 0, name: 'rainbow trout', food: 'rainbow trout', amount: 350, unit: 'g', note: '', reason: 'Usually costs less than salmon' }, { n: 77, name: 'x', food: 'x', amount: 1, unit: 'g', note: '', reason: '' }], steps: [{ n: 1, text: 'Lay the trout in a dish.' }] }; };
  await go('/recipe/sample-dill-salmon'); await btn('Swap with AI').tap(); await h('Swap ingredients'); await find('Cheaper'); await says('1 swap'); await says('Lay the trout'); await shot('swap'); await btn('Save as a new recipe').tap(); await h('Oven salmon with dill potatoes (cheaper)'); assert.match(await id('ingredients').innerText(), /trout/); await btn('Edit').waitFor();
  await go('/swap/sample-dill-salmon'); await page.getByRole('radio', { name: 'Lactose-free' }).tap(); await says('already lactose-free');
  ai.answer = () => ({ swaps: [{ n: 1, name: 'white beans', food: 'canned white beans', amount: 400, unit: 'g', note: '', reason: 'More protein than potato' }], steps: [] }); await find('More protein'); await says('Per serving, estimated'); const [now, was] = [await id('new-protein').innerText(), 49]; assert.ok(parseInt(now, 10) > was); await shot('swap-protein');
  ai.answer = () => ({ swaps: [], steps: [] }); await btn('Find swaps').tap(); await says('No good swaps found'); assert.equal(await btn('Save as a new recipe').count(), 0);
  // The AI misses the quark, so the app must not call the result lactose-free.
  ai.answer = () => ({ swaps: [{ n: 1, name: 'oat drink', food: 'oat drink', amount: 2, unit: 'tbsp', note: '', reason: 'No lactose' }], steps: [] }); await go('/swap/sample-bilberry-quark'); await find('Lactose-free'); await says('instead of'); assert.equal(await page.getByText('No lactose found').count(), 0); await shot('swap-lactose'); await btn('Save as a new recipe').tap(); await h('(changed)');
});
await step('Scrolled content stays out from behind the clock', async () => {
  const cdp = await ctx.newCDPSession(page), clock = (y) => page.evaluate((to) => { const all = [...document.querySelectorAll('div')].filter((e) => e.checkVisibility() && getComputedStyle(e).overflowY === 'auto' && e.scrollHeight > e.clientHeight + 40); for (const e of all) e.scrollTop = to; return new Promise((f) => { setTimeout(() => f(Boolean([...document.querySelectorAll('[data-testid=behind-clock]')].find((e) => e.checkVisibility() && e.offsetHeight === 59))), 250); }); }, y);
  await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 59, topMax: 59 } });
  for (const p of ['/', '/import', '/mine', '/list', '/plan', '/add']) { await go(p); assert.equal(await clock(300), true, p); }
  await go('/recipe/sample-dill-salmon'); assert.equal(await clock(0), false, 'the picture reaches the top edge'); assert.equal(await clock(500), true);
  await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: {} });
});
await step('Controls are big enough and fit on small phones', async () => {
  for (const w of [320, 360]) { await page.setViewportSize({ width: w, height: 700 }); for (const p of ['/', '/import', '/mine', '/add', '/ai', '/account', '/list', '/family', '/stores', '/recipe/sample-dill-salmon', '/plus', '/plan', '/swap/sample-dill-salmon']) {
    await go(p); await page.waitForTimeout(150); const bad = await page.evaluate(() => [...document.querySelectorAll('[role=button],[role=link],[role=checkbox],a,input,textarea')].filter((e) => e.offsetParent).map((e) => [e.getBoundingClientRect(), e.outerHTML.slice(0, 90)]).filter(([r]) => r.width && (r.height < 40 || r.width < 40)).map((x) => x[1])); assert.deepEqual(bad, [], p);
    const wide = await page.evaluate(() => [...document.querySelectorAll('[dir=auto]')].filter((e) => e.offsetParent && e.getBoundingClientRect().right > innerWidth + 1 && !e.closest('[aria-label="Meal"],[aria-label="Choose foods"]')).map((e) => e.textContent.slice(0, 50))); assert.deepEqual(wide, [], p); if (w === 320) await shot(`small${p.replace(/\W/g, '-')}`); } }
});
await step('Videos: YouTube plays in the app after a tap, TikTok and Instagram open outside', async () => {
  const lib = (id, platform, url) => ({ id, data: { title: `${platform} pancakes`, servings: 2, ingredients: [{ amount: 2, unit: 'dl', name: 'milk', key: 'milk', cat: 'dairy' }], steps: ['Mix.'], creator: { name: '@testcook', handle: '@testcook' }, source: { type: 'creator', platform, url, demo: false } } });
  const before = db.library; db.library = [lib('v1', 'youtube', 'https://www.youtube.com/watch?v=abc12345678'), lib('v2', 'tiktok', 'https://www.tiktok.com/@testcook/video/7'), lib('v3', 'instagram', 'https://www.instagram.com/reel/abc/'), lib('v4', 'youtube', 'https://youtube.com/shorts/abc12345678')];
  await page.setViewportSize({ width: 320, height: 700 }); await go('/'); await page.waitForFunction(() => JSON.stringify({ ...localStorage }).includes('youtube pancakes')); // the cards are far down a list that draws only what is near the screen
  const loads = opened.length, frame = page.locator('iframe:visible'); await go('/recipe/lib-v1'); await btn('Play video').waitFor(); assert.equal(await frame.count(), 0); assert.equal(opened.length, loads, 'nothing is loaded from YouTube before the tap'); await shot('video-before');
  const box = await btn('Play video').boundingBox(); assert.ok(box.width >= 120 && box.height >= 70); await btn('Play video').tap(); await frame.waitFor(); assert.match(await frame.getAttribute('src'), /^https:\/\/www\.youtube-nocookie\.com\/embed\/abc12345678\?/); let size = await frame.boundingBox(); assert.ok(size.width >= 200 && size.height >= 200, JSON.stringify(size)); await btn('Watch on YouTube').waitFor(); await shot('video-playing'); const bar = await btn('Add to shopping list').boundingBox(); assert.ok(size.y >= 0 && size.y + size.height <= bar.y, 'the whole player shows above the bar: nothing may cover it');
  await go('/recipe/lib-v4'); await btn('Play video').tap(); size = await frame.boundingBox(); assert.ok(size.height > size.width, 'a Short is tall');
  for (const [r, name, url] of [['v2', 'TikTok', 'https://www.tiktok.com/@testcook/video/7'], ['v3', 'Instagram', 'https://www.instagram.com/reel/abc/']]) { await go(`/recipe/lib-${r}`); await btn(`Watch on ${name}`).tap(); await page.waitForTimeout(400); assert.ok(opened.includes(url)); assert.equal(await frame.count(), 0); assert.equal(await btn('Play video').count(), 0); if (r === 'v2') await shot('watch-on-tiktok'); }
  db.library = before; await page.setViewportSize({ width: 390, height: 844 });
});
await step('Real recipes: source, note and a bookmark, not an own copy', async () => {
  await go('/recipe/open-cod-leek-braise'); await h('Braised cod with leeks'); await btn('Open original').waitFor(); await says('doesn’t endorse Munchlore'); assert.equal(await page.locator(':visible').getByText('Sample', { exact: true }).filter({ visible: true }).count(), 0); await shot('real-recipe');
  await btn('Save').tap(); await btn('Saved').waitFor(); assert.equal(await btn('Edit').count(), 0); await btn('Saved').tap(); await btn('Save').waitFor(); await btn('Open original').tap(); await page.waitForTimeout(400); assert.ok(opened.some((u) => u.includes('nhlbi.nih.gov') && u.endsWith('/braised-cod-leeks')));
});
if (problems.length) { failed++; console.log('Page errors:', [...new Set(problems)].map((x) => x.slice(0, 300))); }
await browser.close(); server.close();
console.log(failed ? `${failed} FAILED` : 'ALL PASSED');
process.exit(failed ? 1 : 0);
