/** Accounts, Plus and AI search on a phone-sized screen. The real search function runs; Supabase and the AI are stand-ins. */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { serve } from '../tools/serve.mjs';
import { handle } from '../supabase/functions/ai-search/handler.js';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT ?? 'playwright');
const PORT = 8098, URL0 = `http://localhost:${PORT}/kauha/`, SHOTS = process.env.SHOTS, API = 'https://project.example.dev';
const server = await serve(PORT, { '/src/config.js': `export default { url: '${API}', key: 'public-key' };` });
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const db = { member: null, library: [], verdict: () => (db.member?.plan === 'plus' ? 'ok' : 'plan'), refreshes: 0, deleted: false, token: 'access-1' };
const asked = [];
const user = { id: 'u1', email: 'cook@example.com' };
const grant = () => ({ access_token: db.token, refresh_token: 'r', expires_in: 3600, user });
/** Stands in for Supabase and Google when the search function calls them. */
const behind = async (url, o) => {
  const json = (b, status = 200) => new Response(JSON.stringify(b), { status });
  if (url.endsWith('/auth/v1/user')) return o.headers.authorization === `Bearer ${db.token}` ? json(user) : json({}, 401);
  if (url.includes('/rpc/use_ai_search')) return json(db.verdict());
  if (url.includes('/library_recipes')) return json(db.library);
  const { contents: [{ parts: [{ text }] }] } = JSON.parse(o.body); asked.push(text);
  const rows = text.split('\n').filter((l) => l.startsWith('{')).map((l) => JSON.parse(l));
  const results = /nothing/.test(text.split('Request:')[1]) ? [] : rows.filter((r) => r.ingredients.some((i) => /tofu/i.test(i))).map((r) => ({ n: r.n, reason: 'Tofu <b>and</b> ready in one pan' }));
  return json({ candidates: [{ content: { parts: [{ text: JSON.stringify({ results }) }] } }] });
};
await ctx.route((u) => u.port !== String(PORT), async (route) => {
  const req = route.request(), u = new URL(req.url()), origin = new URL(URL0).origin;
  const headers = { 'access-control-allow-origin': origin, 'access-control-allow-headers': '*, authorization, apikey, content-type, prefer', 'access-control-allow-methods': '*' };
  const json = (b, status = 200) => route.fulfill({ status, headers, contentType: 'application/json', body: JSON.stringify(b) });
  if (db.down) return route.abort();
  if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
  if (req.headers().apikey !== 'public-key') return route.abort();
  const body = req.postData() ? req.postDataJSON() : null, auth = req.headers().authorization;
  if (u.pathname === '/auth/v1/otp') return body.email === 'stranger@example.com' ? json({ error_code: 'email_address_not_authorized' }, 400) : json({});
  if (u.pathname === '/auth/v1/verify') return body.token === '123456' && body.email === user.email ? json(grant()) : json({ error_code: 'otp_expired' }, 403);
  if (u.pathname === '/auth/v1/token') { db.refreshes++; if (db.deleted) return json({ error_code: 'refresh_token_not_found' }, 400); db.token = `access-${db.refreshes + 1}`; return json(grant()); }
  if (u.pathname === '/auth/v1/user') return auth === `Bearer ${db.token}` ? json(user) : json({}, 401);
  if (u.pathname === '/auth/v1/logout') return route.fulfill({ status: 204, headers });
  if (u.pathname === '/rest/v1/memberships') return json(db.member ? [db.member] : []);
  if (u.pathname === '/rest/v1/rpc/delete_my_account') { db.deleted = true; return route.fulfill({ status: 204, headers }); }
  if (u.pathname === '/rest/v1/library_recipes' && req.method() === 'POST') { db.library.unshift({ id: body.id, data: body.data }); return route.fulfill({ status: 201, headers }); }
  if (u.pathname === '/rest/v1/library_recipes') return json(db.library);
  if (u.pathname === '/functions/v1/ai-search') {
    const res = await handle(new Request(u, { method: 'POST', headers: { authorization: auth }, body: req.postData() }), { url: API, publicKey: 'public-key', secretKey: 's', aiKey: 'k', origin }, behind);
    return route.fulfill({ status: res.status, headers, contentType: 'application/json', body: await res.text() });
  }
  return route.abort();
});
const page = await ctx.newPage(); page.setDefaultTimeout(5000);
const problems = []; page.on('pageerror', (e) => problems.push(e.message)); page.on('console', (m) => { if (m.type() === 'error' && !/status of [45]|ERR_FAILED/.test(m.text())) problems.push(m.text()); });
const shot = async (n) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${n}.png` }); };
const go = async (h) => { await page.goto('about:blank'); await page.goto(URL0 + h); await page.locator('#view > *').first().waitFor(); };
const btn = (name) => page.getByRole('button', { name, exact: true });
const notice = (x) => page.locator('.notice', { hasText: x }).waitFor();
const toast = (x) => page.locator('#toast.on', { hasText: x }).waitFor();
const search = async (q) => { await page.locator('#ask textarea').fill(q); await btn('Find recipes').tap(); };
let failed = 0;
const step = async (name, fn) => { try { await fn(); assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'page is too wide'); console.log(`ok   ${name}`); } catch (e) { failed++; console.log(`FAIL ${name}\n     ${String(e.message).slice(0, 700)}`); await shot(`plus-fail-${failed}`); } };

await step('Signed out: AI search explains Plus and offers sign-in', async () => {
  await go(''); await page.locator('.ask').tap(); await notice('Sign in to use it'); assert.equal(await page.locator('#ask').count(), 0); await shot('ai-locked');
  await page.getByRole('link', { name: 'Sign in' }).tap(); await btn('Email me').tap(); assert.match(await page.locator('.error').innerText(), /full email/);
  await page.locator('input[type=email]').fill('stranger@example.com'); await btn('Email me').tap(); await page.locator('.error', { hasText: 'can’t sign in yet' }).waitFor();
});
await step('Sign in with a code', async () => {
  await page.locator('input[type=email]').fill('cook@example.com'); await btn('Email me').tap(); await page.locator('.lead', { hasText: 'cook@example.com' }).waitFor(); await shot('code');
  await page.locator('#code input').fill('000000'); await btn('Sign in').tap(); await page.locator('.error', { hasText: 'wrong or too old' }).waitFor();
  await page.locator('#code input').fill('123456'); await btn('Sign in').tap(); await page.locator('.plan', { hasText: 'Free' }).waitFor();
});
await step('A free account stays locked, and Plus opens it', async () => {
  await go('#/ai'); await notice('isn’t on sale yet'); assert.equal(await page.locator('#ask').count(), 0);
  db.member = { plan: 'plus', ends_at: '2020-01-01T00:00:00Z', editor: false }; await go('#/ai'); await notice('isn’t on sale yet');
  db.member = { plan: 'plus', ends_at: null, editor: false }; await go('#/ai'); await page.locator('#ask').waitFor();
  await go('#/account'); await page.locator('.plan', { hasText: 'Plus' }).waitFor(); await shot('account');
});
await step('AI search finds recipes and gives reasons', async () => {
  await go('#/ai'); await btn('Find recipes').tap(); await page.locator('.error', { hasText: 'Write what' }).waitFor();
  await search('cosy tofu dinner in one pan'); await page.locator('.card-reason').first().waitFor(); assert.equal(await page.locator('#answer .card').count(), 1);
  assert.equal(await page.locator('.card-reason').first().innerText(), 'Tofu <b>and</b> ready in one pan'); assert.ok(!asked[0].includes('golden on every side'), 'steps are not sent');
  await page.locator('#answer').scrollIntoViewIfNeeded(); await shot('ai-results');
  await page.locator('#answer .card').tap(); await page.locator('h1', { hasText: 'Red lentil curry' }).waitFor(); await btn('Back').tap(); await page.locator('#answer .card').waitFor(); assert.match(await page.locator('#ask textarea').inputValue(), /cosy/);
  await search('nothing fits'); await page.locator('.empty', { hasText: 'Nothing in the library fits' }).waitFor();
});
await step('Limits and failures are explained', async () => {
  const real = db.verdict; db.verdict = () => 'limit'; await search('tofu'); await page.locator('.error', { hasText: 'tomorrow' }).waitFor();
  db.verdict = () => 'odd'; await search('tofu'); await page.locator('.error', { hasText: 'tomorrow' }).waitFor(); db.verdict = real;
  db.down = true; await search('tofu'); await page.locator('.error', { hasText: 'Couldn’t connect' }).waitFor(); db.down = false;
});
await step('Only an editor can add a video recipe, and everyone then finds it', async () => {
  await go('#/import'); await page.locator('#caption textarea').fill('Crispy tofu tacos\n300 g tofu\n4 corn tortillas\n1. Fry the tofu.\n2. Fill the tortillas.'); await page.locator('#caption input[type=url]').fill('https://www.tiktok.com/@cook/video/7'); await btn('Read text').tap(); await btn('Save recipe').tap(); await page.locator('h1', { hasText: 'Crispy tofu tacos' }).waitFor();
  assert.equal(await page.locator('#publish').count(), 0); const here = page.url().split('/kauha/')[1];
  db.member.editor = true; await go('#/account'); await page.waitForTimeout(200); await go(here); await btn('Add to the shared library').tap(); await toast('Everyone can now find');
  await go(''); assert.equal(await page.locator('#grid > li').count(), 13); const card = page.locator('.card', { hasText: 'Crispy tofu tacos' }); assert.match(await card.innerText(), /TikTok/);
  await page.locator('[data-food=tofu]').tap(); assert.equal(await page.locator('#grid > li').count(), 3); await shot('library'); await card.tap(); await page.locator('#ings li').first().waitFor(); assert.equal(await page.getByRole('link', { name: 'Edit' }).count(), 0);
  await go('#/ai'); await search('tofu tacos'); await page.locator('#answer .card', { hasText: 'Crispy tofu tacos' }).first().waitFor();
});
await step('A video added by someone else while the app is open can be found', async () => {
  db.library.unshift({ id: 'late', data: { title: 'Late tofu ramen', source: { type: 'import', platform: 'youtube', url: 'javascript:alert(1)' }, ingredients: [{ name: 'tofu', catalogueId: 'tofu', amount: 200, unit: 'g' }] } });
  await search('tofu again'); await page.locator('#answer .card', { hasText: 'Late tofu ramen' }).waitFor();
});
await step('The sign-in is renewed when it runs out', async () => {
  const old = db.refreshes; await page.evaluate(async () => { const s = await import('./src/store.js'); await s.setSetting('session', { ...s.settings().session, until: 0 }); });
  await search('tofu'); await page.locator('#answer .card').first().waitFor(); await page.waitForTimeout(200); assert.equal(db.refreshes, old + 1);
});
await step('Sign out, then sign in with the link in the email', async () => {
  await go('#/account'); await btn('Sign out').tap(); await page.locator('input[type=email]').waitFor();
  const link = `#access_token=${db.token}&refresh_token=r&expires_in=3600&type=magiclink`;
  await go(link); await toast('asked for on another phone'); assert.equal(await page.locator('.plan').count(), 0); assert.ok(!page.url().includes('access_token'));
  await page.locator('input[type=email]').fill('cook@example.com'); await btn('Email me').tap(); await page.locator('#code').waitFor();
  await go(link); await page.locator('.plan', { hasText: 'Plus' }).waitFor(); assert.ok(!page.url().includes('access_token'));
  await go('#error=access_denied&error_code=otp_expired'); await toast('too old');
});
await step('Delete the account; recipes on the phone stay', async () => {
  await go('#/account'); await btn('Delete account').tap(); await shot('delete'); await page.locator('dialog #yes').tap(); await page.locator('input[type=email]').waitFor(); assert.ok(db.deleted);
  await go('#/mine'); await page.locator('.card', { hasText: 'Crispy tofu tacos' }).waitFor();
});
if (problems.length) { failed++; console.log('Page errors:', [...new Set(problems)]); }
await browser.close(); server.close();
console.log(failed ? `${failed} FAILED` : 'ALL PASSED');
process.exit(failed ? 1 : 0);
