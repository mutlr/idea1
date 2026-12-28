/**
 * A creator sends in a recipe, an editor checks it, and it reaches everyone, on phone-sized screens (npm run test:screens).
 * The database is the real one from supabase/migrations, in a small Postgres. The sign-in and YouTube are stand-ins.
 */
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
const need = createRequire(import.meta.url);
const { chromium } = need(process.env.PLAYWRIGHT ?? 'playwright'), { PGlite } = need(process.env.PGLITE ?? '@electric-sql/pglite');
const PORT = Number(process.env.PORT) || 8096, URL0 = `http://localhost:${PORT}`, SHOTS = process.env.SHOTS, ROOT = new URL('../dist-web', import.meta.url).pathname;
const TYPES = { js: 'text/javascript', html: 'text/html', ttf: 'font/ttf', png: 'image/png' };
const server = createServer((q, r) => {
  let f = ROOT + decodeURIComponent(q.url.split('?')[0]);
  if (f.includes('..') || !existsSync(f) || statSync(f).isDirectory()) f = `${ROOT}/index.html`;
  r.writeHead(200, { 'content-type': TYPES[f.split('.').pop()] ?? 'application/octet-stream' }).end(readFileSync(f));
}).listen(PORT);

const IDS = { crea: '00000000-0000-4000-8000-00000000000a', edda: '00000000-0000-4000-8000-00000000000b' };
const db = new PGlite();
await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
  create schema auth; create table auth.users (id uuid primary key, email text, email_confirmed_at timestamptz default now());
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
  grant usage on schema auth, public to anon, authenticated, service_role; insert into auth.users values ('${IDS.crea}', 'crea@example.com'), ('${IDS.edda}', 'edda@example.com');`);
const folder = new URL('../supabase/migrations/', import.meta.url);
for (const f of readdirSync(folder).sort()) await db.exec(readFileSync(new URL(f, folder), 'utf8'));
await db.query(`insert into memberships (user_id, editor) values ('${IDS.edda}', true)`);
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
    if (p.old && /rpc\/(creator|review)/.test(u.pathname)) return json({ code: 'PGRST202', message: 'not found' }, 404);
    if (p.offline || !u.hostname.endsWith('.supabase.co')) return route.abort();
    const me = req.headers().authorization?.replace('Bearer ', ''), body = req.postData() ? req.postDataJSON() : null;
    try {
      if (u.pathname === '/auth/v1/otp') return json({});
      if (u.pathname === '/auth/v1/verify') { const name = body.email.split('@')[0]; return json({ access_token: name, refresh_token: 'r', expires_in: 3600, user: { id: IDS[name], email: body.email } }); }
      if (u.pathname === '/auth/v1/logout') return route.fulfill({ status: 204, headers });
      if (u.pathname === '/rest/v1/library_recipes') return json(await as(null, 'select id, data from library_recipes where published order by created_at desc'));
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
const step = async (name, fn) => { try { await fn(); console.log(`ok   ${name}`); } catch (e) { failed++; console.log(`FAIL ${name}\n     ${String(e.message).split('\n').slice(0, 9).join('\n     ')}\n     ${e.stack.split('\n').find((l) => l.includes('creators.mjs')) ?? ''}`); for (const p of [crea, edda]) await p?.shot(`fail-${failed}-${p.who}`).catch(() => {}); } };
const [crea, edda] = await Promise.all([phone('crea'), phone('edda')]);
const check = (p, name) => p.page.getByRole('checkbox', { name, exact: true }).tap();
await step('Hidden from everyone who isn’t invited, and while the server lacks the tables', async () => {
  await crea.go('/creator'); await crea.says('Sign in with the email address'); crea.old = true; await crea.signIn(); await crea.page.waitForTimeout(500); assert.equal(await crea.btn('For creators').count(), 0); await crea.go('/creator'); await crea.btn('Try again').waitFor(); crea.old = false;
  await crea.go('/account'); await crea.page.waitForTimeout(500); assert.equal(await crea.btn('For creators').count(), 0); assert.equal(await crea.btn('Recipes to check').count(), 0); await crea.go('/creator'); await crea.says('by invitation for now'); assert.equal(await crea.btn('Send recipe').count(), 0); await crea.go('/review'); await crea.says('Only editors');
  await db.query("insert into creator_invites (email) values ('crea@example.com')"); await crea.go('/account'); await crea.btn('For creators').tap(); await crea.says('opens soon'); assert.equal(await crea.btn('Send recipe').count(), 0); await crea.shot('creator-closed');
});
await step('A creator writes a recipe and sends it, only with the permission ticked', async () => {
  await db.query('update permission_texts set approved = true'); await crea.go('/creator'); await crea.says('appears here once'); await crea.btn('Write a recipe').tap(); await crea.field('Recipe text').fill('Leek soup\n2 leeks\n1 l water\n1. Boil.\n2. Blend.'); await crea.btn('Turn into a recipe').tap(); await crea.btn('Save recipe').tap(); await crea.page.getByRole('heading', { name: 'Leek soup' }).waitFor();
  await crea.go('/creator'); await crea.btn('Send recipe').tap(); await crea.says('Choose a recipe that has'); await crea.says('Paste the link to the video'); await crea.says('Type your account name'); await crea.says('We need your permission'); await crea.shot('creator-errors');
  await crea.page.getByRole('button', { name: /Choose a recipe/ }).tap(); await crea.page.getByRole('menuitem', { name: 'Leek soup' }).tap(); await crea.field('Link to your video').fill('https://example.com/video'); await crea.field('Your account name there').fill('@crea'); await crea.btn('Send recipe').tap(); await crea.says('Paste the link to the video'); await crea.field('Link to your video').fill('https://www.youtube.com/watch?v=abc12345678');
  await crea.btn('Send recipe').tap(); await crea.says('We need your permission'); assert.equal((await db.query('select * from submissions')).rows.length, 0); await check(crea, 'I agree to all of the above'); await crea.shot('creator-form'); crea.offline = true; await crea.btn('Send recipe').tap(); await crea.says('Couldn’t connect'); crea.offline = false; await crea.btn('Send recipe').tap(); await crea.id('submission').waitFor(); await crea.says('Being checked'); assert.equal(await crea.page.getByRole('checkbox', { name: 'I agree to all of the above' }).getAttribute('aria-checked'), 'false', 'each recipe is agreed to separately'); await crea.shot('creator-sent');
});
await step('An editor checks it, and then it is in everyone’s library with the video', async () => {
  await edda.signIn(); await edda.btn('Recipes to check').tap(); await edda.id('waiting').waitFor(); await edda.says('crea@example.com'); await edda.says('Boil.'); await edda.shot('creator-review'); await edda.btn('Add to library').tap(); await edda.says('First check that the account'); await check(edda, 'I’ve checked that this person controls the account'); await edda.btn('Add to library').tap(); await edda.says('Nothing to check');
  await edda.go('/'); await edda.page.evaluate(() => localStorage.removeItem('library')); await edda.go('/'); await edda.page.getByRole('textbox', { name: 'Search recipes' }).fill('leek soup'); await edda.id('card').filter({ hasText: 'Leek soup' }).first().tap(); await edda.btn('Play video').waitFor(); await edda.says('@crea'); await crea.go('/creator'); await crea.says('In Munchlore');
});
await step('The creator withdraws it, and it leaves the library', async () => {
  await crea.btn('Withdraw').tap(); await crea.btn('Withdraw recipe').tap(); await crea.says('Withdrawn'); assert.equal((await db.query('select * from library_recipes')).rows.length, 0); assert.equal(await crea.btn('Withdraw').count(), 0); await edda.page.evaluate(() => localStorage.removeItem('library')); await edda.go('/'); await edda.page.waitForTimeout(800); assert.equal(await edda.id('card').filter({ hasText: 'Leek soup' }).count(), 0);
});
await step('Fits a small phone', async () => {
  for (const [p, path] of [[crea, '/creator'], [edda, '/review']]) { await p.page.setViewportSize({ width: 320, height: 700 }); await p.go(path); await p.page.waitForTimeout(600); const bad = await p.page.evaluate(() => [...document.querySelectorAll('[role=button],[role=checkbox],input,textarea,[dir=auto]')].filter((e) => e.offsetParent).filter((e) => { const r = e.getBoundingClientRect(); return r.width && (r.right > innerWidth + 1 || (!e.matches('[dir=auto]') && r.height < 40)); }).map((e) => e.outerHTML.slice(0, 90))); assert.deepEqual(bad, [], path); }
});
if (problems.length) { failed++; console.log('Page errors:', [...new Set(problems)].map((x) => x.slice(0, 300))); }
await browser.close(); server.close(); await db.close();
console.log(failed ? `${failed} FAILED` : 'ALL PASSED');
process.exit(failed ? 1 : 0);
