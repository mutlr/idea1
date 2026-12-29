/**
 * Backup, sync, the shared list and the cheapest store, on two phone-sized screens at once (npm run test:screens).
 * The database is the real one from supabase/migrations, in a small Postgres. Only the sign-in is a stand-in.
 */
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
const need = createRequire(import.meta.url);
const { chromium } = need(process.env.PLAYWRIGHT ?? 'playwright'), { PGlite } = need(process.env.PGLITE ?? '@electric-sql/pglite');
const PORT = 8098, URL0 = `http://localhost:${PORT}`, SHOTS = process.env.SHOTS, ROOT = new URL('../dist-web', import.meta.url).pathname;
const TYPES = { js: 'text/javascript', html: 'text/html', ttf: 'font/ttf', png: 'image/png' };
const server = createServer((q, r) => {
  let f = ROOT + decodeURIComponent(q.url.split('?')[0]);
  if (f.includes('..') || !existsSync(f) || statSync(f).isDirectory()) f = `${ROOT}/index.html`;
  r.writeHead(200, { 'content-type': TYPES[f.split('.').pop()] ?? 'application/octet-stream' }).end(readFileSync(f));
}).listen(PORT);

const IDS = { anna: '00000000-0000-4000-8000-00000000000a', ben: '00000000-0000-4000-8000-00000000000b' };
const db = new PGlite();
await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
  create schema auth; create table auth.users (id uuid primary key, email text, email_confirmed_at timestamptz default now());
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
  grant usage on schema auth, public to anon, authenticated, service_role; insert into auth.users values ('${IDS.anna}'), ('${IDS.ben}');`);
const folder = new URL('../supabase/migrations/', import.meta.url);
for (const f of readdirSync(folder).sort()) await db.exec(readFileSync(new URL(f, folder), 'utf8'));
await db.query(`insert into memberships (user_id, plan) values ('${IDS.anna}', 'plus')`);
/** Runs as that person, one at a time, the way Supabase's own API does. */
const as = (who, sql, args) => db.transaction(async (tx) => { await tx.exec(`set local test.uid = '${IDS[who] ?? ''}'; set local role authenticated`); return (await tx.query(sql, args)).rows; });

const browser = await chromium.launch();
const problems = [];
async function phone(who) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const p = { who, offline: false, calls: 0, slow: 0 };
  await ctx.route((u) => u.port !== String(PORT), async (route) => {
    const req = route.request(), u = new URL(req.url());
    const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*, authorization, apikey, content-type, prefer, accept', 'access-control-allow-methods': '*' };
    const json = (b, status = 200) => route.fulfill({ status, headers, contentType: 'application/json', body: JSON.stringify(b) });
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
    if (p.offline || !u.hostname.endsWith('.supabase.co')) return route.abort();
    const me = req.headers().authorization?.replace('Bearer ', ''), body = req.postData() ? req.postDataJSON() : null;
    try {
      if (u.pathname === '/auth/v1/otp') return json({});
      if (u.pathname === '/auth/v1/verify') { const name = body.email.split('@')[0]; return json({ access_token: name, refresh_token: 'r', expires_in: 3600, user: { id: IDS[name], email: body.email } }); }
      if (u.pathname === '/auth/v1/logout') return route.fulfill({ status: 204, headers });
      if (u.pathname === '/rest/v1/library_recipes') return json([]);
      if (u.pathname === '/rest/v1/memberships') return json(await as(me, 'select plan, ends_at, editor from memberships'));
      if (u.pathname === '/rest/v1/sync_rows') {
        const q = Object.fromEntries([...u.searchParams].filter(([k]) => k !== 'seq')), [gt, lte] = u.searchParams.getAll('seq').map((x) => Number(x.split('.')[1]));
        return json(await as(me, `select kind, id, data, seq::int from sync_rows where space = $1 and seq > $2 and seq <= $3 ${q.data ? 'and data is not null' : ''} order by seq limit ${Number(q.limit)}`, [q.space.slice(3), gt, lte]));
      }
      const name = u.pathname.match(/^\/rest\/v1\/rpc\/(\w+)$/)?.[1];
      if (name) { p.calls++; const keys = Object.keys(body); const [row] = await as(me, `select ${name}(${keys.map((k, i) => `${k} => $${i + 1}`)}) as v`, keys.map((k) => body[k])); if (name === 'sync_start' && p.slow) await new Promise((f) => { setTimeout(f, p.slow); }); return name === 'delete_my_account' ? route.fulfill({ status: 204, headers }) : json(row.v); }
    } catch (e) { return json({ code: e.code, message: e.message }, 400); }
    return route.abort();
  });
  const page = await ctx.newPage(); page.setDefaultTimeout(9000);
  page.on('pageerror', (e) => problems.push(`${who}: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) problems.push(`${who}: ${m.text()}`); });
  const btn = (name) => page.getByRole('button', { name, exact: true }), field = (name) => page.getByRole('textbox', { name, exact: true }), id = (n) => page.locator(`[data-testid="${n}"]:visible`);
  return Object.assign(p, {
    page, btn, field, id,
    go: async (path) => { await page.goto('about:blank'); await page.goto(URL0 + path); await page.getByRole('heading').first().waitFor(); },
    says: (x) => page.locator(':visible', { hasText: x }).last().waitFor(),
    item: (x) => id('item').filter({ hasText: x }),
    add: async (x) => { await field('Add an item').fill(x); await field('Add an item').press('Enter'); },
    tick: (x) => page.getByRole('checkbox', { name: x }).tap(),
    gone: (x) => id('item').filter({ hasText: x }).waitFor({ state: 'detached' }),
    signIn: async () => { await p.go('/account'); await field('Email').fill(`${who}@example.com`); await btn('Email me').tap(); await field('Code from the email').fill('123456'); await btn('Sign in').last().tap(); await p.says('Signed in as'); },
    shot: async (n) => { if (SHOTS) { await page.waitForTimeout(400); await page.screenshot({ path: `${SHOTS}/${n}.png` }); } },
  });
}
let failed = 0;
const step = async (name, fn) => { try { await fn(); console.log(`ok   ${name}`); } catch (e) { failed++; console.log(`FAIL ${name}\n     ${String(e.message).split('\n').slice(0, 9).join('\n     ')}\n     ${e.stack.split('\n').find((l) => l.includes('two-phones')) ?? ''}`); for (const p of [anna, ben, anna2]) await p?.shot(`fail-${failed}-${p.who}`).catch(() => {}); } };
const live = async (kind) => (await db.query('select r.id, r.data from sync_rows r join spaces s on s.id = r.space where s.kind = $1 and r.data is not null order by r.seq', [kind])).rows;
const price = async (p, item, chain, value, size) => { await p.page.getByRole('button', { name: item }).last().tap(); await p.page.getByRole('radio', { name: chain }).tap(); await p.field('Price (€)').fill(value); await p.field('Pack size').fill(size); await p.btn('Save price').tap(); await p.says('Price saved'); };

const [anna, ben] = await Promise.all([phone('anna'), phone('ben')]); let anna2;
await step('Backup: what is on the phone goes to the account', async () => {
  await anna.go('/recipe/sample-dill-salmon'); await anna.btn('Save').tap(); await anna.says('Saved to My recipes'); await anna.go('/list'); await anna.add('1 l milk'); await anna.add('10 eggs');
  await anna.signIn(); await anna.says('Last backed up'); await anna.shot('account-plus'); assert.equal((await live('personal')).length, 3);
});
await step('Restore: a new phone gets everything, and both stay the same', async () => {
  anna2 = await phone('anna'); await anna2.signIn(); await anna2.says('Last backed up'); await anna2.go('/list'); assert.equal(await anna2.id('item').count(), 2); await anna2.go('/mine'); await anna2.id('card').filter({ hasText: /salmon/i }).waitFor();
  await anna2.go('/list'); await anna2.tick(/milk/); await anna2.says('In the basket'); await anna2.page.waitForTimeout(2500); await anna.go('/list'); await anna.says('In the basket'); await anna.tick(/milk/);
  await anna.page.waitForTimeout(2500); await anna.go('/mine'); await anna.id('card').first().tap(); await anna.btn('Saved').tap(); await anna.says('Removed from'); await anna.page.waitForTimeout(2500); await anna2.go('/mine'); await anna2.says('No saved recipes yet'); await anna2.go('/list'); await anna2.item('milk').waitFor();
});
await step('Backup: the meal plan too', async () => {
  await anna.page.evaluate(() => { localStorage.plan = JSON.stringify({ start: '2026-12-28', days: [], note: 'my week' }); }); await anna.go('/account'); await anna.says('Last backed up'); await anna.page.waitForTimeout(1500); await anna2.go('/account'); await anna2.page.waitForTimeout(1500);
  assert.equal(await anna2.page.evaluate(() => JSON.parse(localStorage.plan ?? '{}').note), 'my week'); await anna2.page.evaluate(() => localStorage.removeItem('plan')); await anna2.go('/account'); await anna2.page.waitForTimeout(1500); await anna.go('/account'); await anna.page.waitForTimeout(1500); assert.equal(await anna.page.evaluate(() => localStorage.plan ?? null), null);
});
await step('Backup: off, on, and offline', async () => {
  await anna.go('/account'); await anna.btn('Turn off').tap(); await anna.says('stays only on this phone'); await anna.go('/list'); await anna.add('salt'); await anna.page.waitForTimeout(2500); assert.equal((await live('personal')).length, 2);
  await anna.go('/account'); await anna.btn('Turn on').tap(); await anna.says('Last backed up'); await anna.page.waitForTimeout(500); assert.equal((await live('personal')).length, 3);
  anna.offline = true; await anna.go('/list'); await anna.add('butter'); await anna.go('/account'); await anna.says('No connection'); anna.offline = false; await anna.btn('Back up now').tap(); await anna.page.waitForTimeout(1000); assert.equal((await live('personal')).length, 4); assert.equal(await anna.page.getByText('No connection').count(), 0);
});
await step('Family: free members can’t start a list, wrong codes are refused', async () => {
  await ben.go('/list'); await ben.add('2 bananas'); await ben.id('share-row').tap(); await ben.says('You need to sign in'); await ben.signIn(); assert.match(await ben.id('backup').innerText(), /With Plus/); await ben.go('/family'); await ben.says('Starting a shared list is part of Plus'); await ben.shot('family-join');
  await ben.btn('Join list').tap(); await ben.says('Type your name'); await ben.field('Your name').fill('Ben'); await ben.field('Invite code').fill('abc'); await ben.btn('Join list').tap(); await ben.says('8 letters'); await ben.field('Invite code').fill('AAAA-AAAA'); await ben.btn('Join list').tap(); await ben.says('wrong or too old');
});
await step('Family: start, invite, join; the lists become one', async () => {
  await anna.go('/family'); await anna.field('Your name').fill('Anna'); await anna.page.waitForTimeout(1000);
  // An answer from before the list existed arrives after it was made: it must not end the new list.
  anna.slow = 1500; await anna.page.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await anna.page.waitForTimeout(300); await anna.btn('Share my list').tap(); await anna.id('code').waitFor(); await anna.page.waitForTimeout(1800); assert.equal(await anna.page.getByText('The shared list has ended').count(), 0); anna.slow = 0; await anna.shot('family-owner'); const code = await anna.id('code').innerText(); assert.match(code, /^[A-Z2-9]{4}-[A-Z2-9]{4}$/); await anna.page.waitForTimeout(1500);
  await ben.field('Invite code').fill(code.toLowerCase()); await ben.btn('Join list').tap(); await ben.says('Ben (you)'); await ben.says('Anna'); await ben.page.waitForTimeout(1500); await ben.go('/list'); await ben.says('Shared with Anna'); await ben.item('butter').waitFor(); assert.equal(await ben.id('item').count(), 5);
  await anna.go('/list'); await anna.item('banana').waitFor(); await anna.says('Shared with Ben'); assert.equal((await live('household')).length, 5);
});
await step('Family: changes show up on the other phone while it is open', async () => {
  await ben.add('coffee'); await anna.item('coffee').waitFor(); await anna.tick(/coffee/); await ben.says('In the basket'); await anna.shot('list-shared');
  await ben.btn('Remove ticked').tap(); await anna.add('soap'); await ben.item('soap').waitFor({ timeout: 5900 }); const undo = ben.btn('Undo'); if (await undo.count()) { await undo.tap(); await ben.item('coffee').waitFor(); assert.equal(await ben.item('soap').count(), 1); } await ben.page.waitForTimeout(6500); assert.equal(await anna.id('item').count(), await ben.id('item').count());
  // Offline in the shop, then back.
  ben.offline = true; await ben.tick(/milk/); await anna.add('yeast'); await anna.page.waitForTimeout(2500); ben.offline = false; await ben.item('yeast').waitFor(); await ben.page.waitForTimeout(6500); assert.equal(await anna.page.getByRole('checkbox', { name: /milk/ }).getAttribute('aria-checked'), 'true');
  const before = anna.calls; await anna.page.waitForTimeout(11000); assert.ok(anna.calls - before <= 3, `quiet when nothing happens: ${anna.calls - before}`);
});
await step('Family: paused when Plus ends, and goes on when it is back', async () => {
  await db.query("update memberships set plan = 'free'"); await ben.go('/family'); await ben.says('Sharing is paused'); await ben.go('/list'); await ben.add('pepper'); await ben.page.waitForTimeout(2500); assert.ok(!(await live('household')).some((r) => r.data.name === 'pepper')); await db.query("update memberships set plan = 'plus'"); await anna.go('/list'); await anna.item('pepper').waitFor({ timeout: 15000 }).catch(async () => { await ben.go('/list'); await anna.item('pepper').waitFor(); });
});
await step('Cheapest store: locked, then compared fairly', async () => {
  await ben.id('cheapest').tap(); await ben.says('Cheapest store is part of Plus'); await anna.btn('Clear list').tap(); await anna.add('1 l milk'); await anna.add('10 eggs'); await anna.add('1 kg rice'); await anna.id('cheapest').tap(); await anna.says('from two stores');
  await price(anna, 'Add a price for milk', 'K-Ruoka', '1,20', '1'); await price(anna, 'Add a price for eggs', 'K-Ruoka', '3', '10'); await price(anna, 'Add a price for rice', 'K-Ruoka', '2', '1000'); await price(anna, 'Add a price for milk', 'Lidl', '1,30', '1'); await price(anna, 'Add a price for eggs', 'Lidl', '2,20', '10');
  assert.match(await anna.id('best').innerText(), /Lidl is cheapest[\s\S]*€3\.50 for the 2 items[\s\S]*€0\.70 less than K-Ruoka/); assert.equal(await anna.id('split').count(), 0); // €0.10 isn’t worth a second stop assert.match(await anna.id('store').first().innerText(), /2 of 3[\s\S]*Missing prices: rice/); await anna.shot('stores'); await anna.go('/list'); assert.match(await anna.id('cheapest').innerText(), /Lidl is cheapest/); await anna.shot('list-cheapest');
});
await step('Family: remove a member, stop sharing, each keeps a copy', async () => {
  await ben.go('/list'); await ben.item('basmati').waitFor(); await anna.go('/family'); await anna.btn('Remove Ben').tap(); await anna.id('family-yes').tap(); await anna.says('Ben was removed'); await ben.says('The shared list has ended'); assert.equal(await ben.id('item').count(), 3); await ben.says('Share this list'); await ben.add('gum'); await anna.go('/list'); await anna.page.waitForTimeout(3000); assert.equal(await anna.item('gum').count(), 0);
  await anna.go('/family'); await anna.btn('Make a new code').tap(); await anna.id('code').waitFor(); await anna.btn('Stop sharing').tap(); await anna.id('family-yes').tap(); await anna.says('only on your phone again'); await anna.page.waitForTimeout(2500); assert.equal((await live('household')).length, 0); assert.deepEqual((await live('personal')).filter((r) => r.data.name && !r.data.key).map((r) => r.data.name).sort(), ['eggs', 'milk', 'rice']);
  await anna2.go('/list'); await anna2.item('basmati').waitFor(); await anna2.page.waitForTimeout(2500); assert.equal(await anna2.id('item').count(), 3); assert.equal((await live('personal')).filter((r) => r.data.key).length, 5);
});
await step('Account: another person on the same phone, and deleting', async () => {
  await db.query(`insert into memberships (user_id, plan) values ('${IDS.ben}', 'plus')`); await anna2.go('/account'); await anna2.btn('Sign out').tap(); anna2.who = 'ben'; await anna2.field('Email').fill('ben@example.com'); await anna2.btn('Email me').tap(); await anna2.field('Code from the email').fill('123456'); await anna2.btn('Sign in').last().tap(); await anna2.says('backed up to a different account'); await anna2.page.waitForTimeout(1500); assert.equal((await db.query(`select * from sync_rows r join spaces s on s.id = r.space where s.owner = '${IDS.ben}' and r.kind = 'price'`)).rows.length, 0);
  await anna.go('/account'); await anna.btn('Delete account').tap(); await anna.id('delete-yes').tap(); await anna.field('Email').waitFor(); assert.equal((await db.query(`select * from spaces where owner = '${IDS.anna}'`)).rows.length, 0); await anna.go('/list'); assert.equal(await anna.id('item').count(), 3);
});
if (problems.length) { failed++; console.log('Page errors:', [...new Set(problems)].map((x) => x.slice(0, 300))); }
await browser.close(); server.close(); await db.close();
console.log(failed ? `${failed} FAILED` : 'ALL PASSED');
process.exit(failed ? 1 : 0);
