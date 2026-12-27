/** Runs the real database file in a small Postgres, with stand-ins for the parts Supabase provides. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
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
await db.exec(readFileSync(new URL('../supabase/migrations/20261227150000_plus.sql', import.meta.url), 'utf8'));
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
