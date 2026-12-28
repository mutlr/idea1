/** Runs the real database file in a small Postgres, with stand-ins for the parts Supabase provides. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const { PGlite } = createRequire(import.meta.url)(process.env.PGLITE ?? '@electric-sql/pglite');
const db = new PGlite();
const [ANNA, BEN] = ['00000000-0000-4000-8000-00000000000a', '00000000-0000-4000-8000-00000000000b'];
await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
  create schema auth; create table auth.users (id uuid primary key);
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
