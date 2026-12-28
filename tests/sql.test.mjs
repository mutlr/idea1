/** Runs the real database file in a small Postgres, with stand-ins for the parts Supabase provides. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const { PGlite } = createRequire(import.meta.url)(process.env.PGLITE ?? '@electric-sql/pglite');
const db = new PGlite();
const [ANNA, BEN] = ['00000000-0000-4000-8000-00000000000a', '00000000-0000-4000-8000-00000000000b'];
await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
  create schema auth; create table auth.users (id uuid primary key, email text, email_confirmed_at timestamptz default now());
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
  grant usage on schema auth, public to anon, authenticated, service_role;
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  insert into auth.users values ('${ANNA}'), ('${BEN}');`);
const folder = new URL('../supabase/migrations/', import.meta.url);
for (const f of readdirSync(folder).sort()) await db.exec(readFileSync(new URL(f, folder), 'utf8'));
const as = async (role, user, sql) => {
  await db.exec(`set test.uid = '${user ?? ''}'; set role ${role}`);
  try { return (await db.query(sql)).rows; } finally { await db.exec('reset role'); }
};
const use = async (user, limit = 3) => (await as('service_role', null, `select use_ai_search('${user}', ${limit}) as v`))[0].v;
const denied = (p) => assert.rejects(p, /permission denied|row-level security/);

test('only a current Plus plan can search, up to the daily limit', async () => {
  assert.equal(await use(ANNA), 'plan');
  await db.query(`insert into memberships (user_id, plan) values ('${ANNA}', 'plus'), ('${BEN}', 'free')`);
  assert.deepEqual([await use(ANNA), await use(ANNA), await use(ANNA), await use(ANNA), await use(BEN)], ['ok', 'ok', 'ok', 'limit', 'plan']);
  await db.query("update ai_usage set day = day - 1"); assert.equal(await use(ANNA), 'ok');
  await db.query("update memberships set ends_at = now() - interval '1 minute'"); assert.equal(await use(ANNA), 'plan');
});
test('nobody can give themselves Plus or see another plan', async () => {
  assert.equal((await as('authenticated', ANNA, 'select * from memberships')).length, 1);
  await denied(as('authenticated', BEN, "update memberships set plan = 'plus'"));
  await denied(as('authenticated', BEN, `insert into memberships (user_id, plan) values ('${BEN}', 'plus')`));
  await denied(as('authenticated', BEN, `select use_ai_search('${ANNA}', 99)`));
  await denied(as('authenticated', BEN, 'select * from ai_usage'));
  await denied(as('anon', null, 'select * from memberships'));
  await denied(as('anon', null, 'select delete_my_account()'));
});
test('everyone reads the library, only editors change it', async () => {
  const add = `insert into library_recipes (data) values ('{"title":"Soup"}')`;
  await denied(as('anon', null, add)); await denied(as('authenticated', BEN, add));
  await db.query(`update memberships set editor = true where user_id = '${ANNA}'`);
  await as('authenticated', ANNA, add);
  assert.equal((await as('anon', null, 'select * from library_recipes')).length, 1);
  await as('authenticated', BEN, 'delete from library_recipes'); assert.equal((await db.query('select * from library_recipes')).rows.length, 1);
  await as('authenticated', ANNA, 'update library_recipes set published = false');
  assert.equal((await as('anon', null, 'select * from library_recipes')).length, 0); assert.equal((await as('authenticated', ANNA, 'select * from library_recipes')).length, 1);
});
test('deleting an account removes the plan and the counts, and only its own', async () => {
  await as('authenticated', ANNA, 'select delete_my_account()');
  for (const [table, n] of [['auth.users', 1], ['memberships', 1], ['ai_usage', 0], ['library_recipes', 1]]) assert.equal((await db.query(`select * from ${table}`)).rows.length, n, table);
});

const rpc = async (user, call) => (await as('authenticated', user, `select ${call} as v`))[0].v;
const [CARL, DORA, ELLA] = ['c', 'd', 'e'].map((x) => `00000000-0000-4000-8000-00000000000${x}`);
const item = (id, data = { name: id }, kind = 'item') => ({ kind, id, data });
const push = (user, space, since, rows) => rpc(user, `sync_push('${space}', ${since}, '${JSON.stringify(rows)}')`);
test('backup: Plus writes, only the owner reads, and an ended plan can still read', async () => {
  await db.query(`insert into auth.users values ('${CARL}'), ('${DORA}'), ('${ELLA}')`); await db.query(`insert into memberships (user_id, plan) values ('${CARL}', 'plus')`);
  assert.equal((await rpc(DORA, 'sync_start()')).personal, null); const { personal } = await rpc(CARL, 'sync_start()'); assert.equal(personal.seq, 0); assert.equal((await rpc(CARL, 'sync_start()')).personal.id, personal.id);
  assert.deepEqual(await push(CARL, personal.id, 0, [item('1', { title: 'Soup' }, 'recipe'), item('2')]), { seq: 2 });
  assert.deepEqual(await push(CARL, personal.id, 0, [item('3')]), { error: 'stale' }); assert.deepEqual(await push(CARL, personal.id, 2, [item('2', null)]), { seq: 3 });
  assert.deepEqual(await as('authenticated', CARL, 'select id, data, seq::int from sync_rows order by seq'), [{ id: '1', data: { title: 'Soup' }, seq: 1 }, { id: '2', data: null, seq: 3 }]);
  assert.equal((await as('authenticated', DORA, 'select * from sync_rows')).length, 0); assert.deepEqual(await push(DORA, personal.id, 3, [item('4')]), { error: 'gone' });
  await denied(as('authenticated', CARL, "update sync_rows set data = '{}'")); await denied(as('authenticated', CARL, 'select * from spaces')); await denied(as('authenticated', CARL, 'select * from household_members')); await denied(as('anon', null, 'select * from sync_rows')); await denied(as('anon', null, 'select sync_start()')); await denied(as('authenticated', CARL, `select has_plus('${ANNA}')`));
  await assert.rejects(push(CARL, personal.id, 3, [item('5', 'text')])); await assert.rejects(push(CARL, personal.id, 3, [item('5', { a: 1 }, 'Bad kind')]));
  await db.query(`update memberships set plan = 'free' where user_id = '${CARL}'`); assert.deepEqual(await push(CARL, personal.id, 3, [item('6')]), { error: 'plan' }); assert.equal((await as('authenticated', CARL, 'select * from sync_rows')).length, 2); await db.query(`update memberships set plan = 'plus' where user_id = '${CARL}'`);
});
test('household: invite, join, share, remove, end', async () => {
  assert.equal((await rpc(DORA, "household_create('Dora')")).error, 'plan'); assert.equal((await rpc(CARL, "household_create('  ')")).error, 'name');
  let { household: h } = await rpc(CARL, "household_create('Carl')"); assert.match(h.code, /^[A-HJ-NP-Z2-9]{8}$/); assert.equal((await rpc(CARL, "household_create('Carl')")).error, 'already');
  assert.equal((await rpc(DORA, "household_join('AAAAAAAA', 'Dora')")).error, 'invite'); const typed = `${h.code.slice(0, 4)}-${h.code.slice(4)}`.toLowerCase();
  const d = await rpc(DORA, `household_join('${typed}', ' Dora ')`); assert.deepEqual([d.household.code, d.household.owner, d.household.members.map((m) => [m.name, m.me, m.owner])], [null, false, [['Carl', false, true], ['Dora', true, false]]]);
  assert.deepEqual(await push(DORA, h.id, 0, [item('milk')]), { seq: 1 }); assert.equal((await as('authenticated', CARL, "select * from sync_rows where kind = 'item' and id = 'milk'")).length, 1); assert.equal((await as('authenticated', ELLA, 'select * from sync_rows')).length, 0); await assert.rejects(push(DORA, h.id, 1, [item('r', {}, 'recipe')]), /wrong kind/);
  await rpc(DORA, `household_remove('${CARL}')`); await rpc(DORA, 'household_invite()'); assert.equal((await rpc(CARL, 'sync_start()')).household.members.length, 2); assert.equal((await rpc(CARL, 'sync_start()')).household.code, h.code);
  await db.query(`update memberships set plan = 'free' where user_id = '${CARL}'`); assert.equal((await rpc(DORA, 'sync_start()')).household.active, false); assert.deepEqual(await push(DORA, h.id, 1, [item('eggs')]), { error: 'plan' }); assert.equal((await rpc(ELLA, `household_join('${h.code}', 'Ella')`)).error, 'paused'); await db.query(`update memberships set plan = 'plus' where user_id = '${CARL}'`);
  h = (await rpc(CARL, `household_remove('${DORA}')`)).household; assert.deepEqual([h.members.length, h.code], [1, null]); assert.equal((await rpc(DORA, 'sync_start()')).household, null); assert.equal((await as('authenticated', DORA, 'select * from sync_rows')).length, 0); assert.equal((await rpc(DORA, `household_join('${typed}', 'Dora')`)).error, 'invite');
  h = (await rpc(CARL, 'household_invite()')).household; await db.query("update spaces set code_until = now() - interval '1 second' where kind = 'household'"); assert.equal((await rpc(DORA, `household_join('${h.code}', 'Dora')`)).error, 'invite'); h = (await rpc(CARL, 'household_invite()')).household;
  await db.query(`update join_tries set tries = 20 where user_id = '${DORA}'`); assert.equal((await rpc(DORA, `household_join('${h.code}', 'Dora')`)).error, 'tries'); await db.query('update join_tries set day = day - 1'); assert.equal((await rpc(DORA, `household_join('${h.code}', 'Dora')`)).household.members.length, 2);
  for (let i = 1; i <= 4; i++) { const u = `00000000-0000-4000-8000-0000000000f${i}`; await db.query(`insert into auth.users values ('${u}')`); assert.ok((await rpc(u, `household_join('${h.code}', 'P${i}')`)).household); } assert.equal((await rpc(ELLA, `household_join('${h.code}', 'Ella')`)).error, 'house_full');
  assert.equal((await rpc(DORA, 'household_leave()')).household, null); assert.equal((await rpc(CARL, 'sync_start()')).household.members.length, 5);
  await as('authenticated', CARL, 'select delete_my_account()'); for (const table of ['spaces', 'household_members', 'sync_rows']) assert.equal((await db.query(`select * from ${table}`)).rows.length, 0, table);
});

test('creators: closed until a text is approved and the address is invited; an editor adds, the creator withdraws', async () => {
  const [EDDA, CREA, MAX] = ['1', '2', '3'].map((x) => `00000000-0000-4000-8000-0000000000e${x}`);
  await db.query(`insert into auth.users (id, email) values ('${EDDA}', 'edda@example.com'), ('${CREA}', 'Crea@Example.com'), ('${MAX}', 'max@example.com')`); await db.query(`insert into memberships (user_id, editor) values ('${EDDA}', true)`);
  const recipe = { id: 'mine', title: "Crea's soup", ingredients: [{ name: 'leek' }], steps: ['Boil.'], source: { type: 'manual', url: 'https://evil.example' }, creator: { name: 'Someone famous' } };
  const send = (u, { r = recipe, video = 'https://www.tiktok.com/@crea/video/7', account = '@crea', version = 1 } = {}) => rpc(u, `creator_submit('${JSON.stringify(r).replaceAll("'", "''")}', '${video}', '${account}', ${version})`);
  const library = async () => (await as('anon', null, "select id, data from library_recipes where data ->> 'title' like 'Crea%'"));
  assert.deepEqual(await rpc(CREA, 'creator_start()'), { invited: false, permission: null, submissions: [] }); assert.equal((await send(CREA)).error, 'invite');
  await db.query("insert into creator_invites (email) values ('crea@example.com')"); assert.deepEqual([(await rpc(CREA, 'creator_start()')).invited, (await rpc(CREA, 'creator_start()')).permission], [true, null]); assert.equal((await send(CREA)).error, 'permission');
  await db.query('update permission_texts set approved = true'); assert.equal((await rpc(CREA, 'creator_start()')).permission.lines.length, 4); assert.equal((await rpc(MAX, 'creator_start()')).permission, null);
  await db.query(`update auth.users set email_confirmed_at = null where id = '${CREA}'`); assert.equal((await send(CREA)).error, 'invite'); await db.query(`update auth.users set email_confirmed_at = now() where id = '${CREA}'`);
  for (const [bad, error] of [[{ version: 2 }, 'permission'], [{ version: null }, 'permission'], [{ account: ' ' }, 'account'], [{ r: { ...recipe, steps: [] } }, 'recipe'], [{ r: { title: 'x' } }, 'recipe'], ...['http://www.tiktok.com/@a/video/1', 'https://nottiktok.com/x', 'https://tiktok.com.evil.example/x', 'https://evil.example/tiktok.com', 'https://user@evil.example/x', 'javascript:alert(1)', 'https://www.tiktok.com/'].map((video) => [{ video }, 'video'])]) assert.equal((await send(CREA, bad)).error, error, JSON.stringify(bad));
  const sent = await send(CREA); assert.deepEqual(sent.submissions.map((s) => [s.title, s.platform, s.status]), [["Crea's soup", 'tiktok', 'waiting']]); assert.equal((await send(CREA)).error, 'twice'); assert.equal((await library()).length, 0, 'nobody sees it before it is checked');
  await assert.rejects(db.query("update permission_texts set lines = '[]'"), /someone agreed/);
  const s = sent.submissions[0].id, review = (u, add, checked = true) => rpc(u, `review_submission('${s}', ${add}, ${checked}, 'Thanks')`);
  for (const u of [CREA, MAX]) { assert.equal((await rpc(u, 'review_list()')).error, 'editor'); assert.equal((await review(u, true)).error, 'editor'); }
  for (const t of ['submissions', 'creator_invites', 'permission_texts']) { await denied(as('authenticated', EDDA, `select * from ${t}`)); await denied(as('anon', null, `select * from ${t}`)); } await denied(as('anon', null, 'select creator_start()')); await denied(as('anon', null, 'select review_list()'));
  assert.deepEqual((await rpc(EDDA, 'review_list()')).waiting.map((w) => [w.account, w.email, w.permission]), [['@crea', 'Crea@Example.com', 1]]); assert.equal((await review(EDDA, true, false)).error, 'account'); assert.deepEqual(await review(EDDA, true), { waiting: [] });
  const [row] = await library(); assert.deepEqual([row.data.id, row.data.creator, row.data.source], [undefined, { name: '@crea', handle: '@crea' }, { type: 'creator', platform: 'tiktok', url: 'https://www.tiktok.com/@crea/video/7', demo: false }]); assert.deepEqual(await review(EDDA, true), { waiting: [] }); assert.equal((await library()).length, 1, 'adding twice adds once');
  await rpc(MAX, `creator_withdraw('${s}')`); assert.equal((await library()).length, 1, 'only the creator can withdraw'); assert.equal((await rpc(CREA, `creator_withdraw('${s}')`)).submissions[0].status, 'withdrawn'); assert.equal((await library()).length, 0);
  const again = (await send(CREA)).submissions.find((x) => x.status === 'waiting').id; await rpc(EDDA, `review_submission('${again}', true, true)`); assert.equal((await library()).length, 1); await as('authenticated', CREA, 'select delete_my_account()'); assert.equal((await library()).length, 0, 'deleting the account removes the recipes');
});
