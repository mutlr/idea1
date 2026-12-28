/**
 * Backup and sync, and the household's shared shopping list.
 * Everything is on the phone first. This sends what changed and fetches what others changed: when the app opens,
 * shortly after each change, and every few seconds while a shared list is on screen.
 */
import { AppState } from 'react-native';
import * as cloud from './cloud.js';
import * as store from './store.js';
import { makeRecipe } from './lib/recipe.js';
import { changes, fingerprint, merge, onePricePerStore, readItem } from './lib/sync.js';

/** What is synced. all: what this phone has. read: data from the server made safe to show, or null. write: replace it all. */
const KINDS = {
  recipe: { all: () => store.savedRecipes().map((r) => [r.id, r]), read: (id, d) => makeRecipe({ ...d, id }), write: (m) => store.replaceRecipes([...m.values()]) },
  price: { all: () => store.prices().map((p) => [p.id, p]), read: (id, d) => (d.key && d.price > 0 && d.amount > 0 ? { ...d, id } : null), write: (m) => store.setPrices(onePricePerStore([...m.values()]), true) },
  item: { all: () => store.shopping().map((i) => [i.id, i]), read: readItem, write: (m) => store.setShopping([...m.values()], true) },
  plan: { all: () => (store.plan?.() ? [['week', store.plan()]] : []), read: (_, d) => d, write: (m) => store.setPlan?.(m.get('week') ?? null, true) },
};
const BATCH = 300;

const saved = () => store.sync() ?? { user: null, off: false, spaces: {}, household: null, at: null };
const update = (v) => store.setSync({ ...saved(), ...v });
export const household = () => (cloud.session() ? store.sync()?.household ?? null : null);
export const lastBackup = () => store.sync()?.at ?? null;
/** 'on', 'off', or 'other' when this phone was last backed up to someone else's account. */
export const backup = () => (saved().other ? 'other' : saved().off ? 'off' : 'on');

let state = { busy: false, error: null };
export const status = () => state;
/** A shared list looks for news this often while it is on screen. */
export const LIVE_MS = 5000;
const report = (v) => { const next = { ...state, ...v }; if (next.busy !== state.busy || next.error !== state.error) { state = next; store.changed(); } };
let onEnded = () => {};
/** Called when someone else ended the shared list, or removed this person from it. */
export const onHouseholdEnded = (f) => { onEnded = f; };

function takeInfo(info) {
  const before = saved(), h = info.household;
  if (before.household && before.household.id !== h?.id) { delete before.spaces[before.household.id]; if (!h) onEnded(); }
  const next = { user: before.user ?? (info.personal ? info.user : null), other: Boolean(before.user && before.user !== info.user), household: h && { ...h, seq: undefined } };
  if (fingerprint(next) !== fingerprint({ user: before.user, other: before.other, household: before.household })) update({ ...next, spaces: before.spaces });
}

/** Returns false if the server changed meanwhile and this has to start again. */
async function syncSpace(space, kinds, canWrite, stillMe) {
  const known = saved().spaces[space.id];
  // A lower number than we have seen means that the server was put back to an older copy: compare everything again.
  let { cursor, base } = known && known.cursor <= space.seq ? known : { cursor: 0, base: {} };
  const rows = space.seq > cursor ? await cloud.pull(space.id, cursor, space.seq) : [];
  if (!stillMe()) return true;
  const local = new Map(kinds.flatMap((kind) => KINDS[kind].all().map(([id, data]) => [`${kind}/${id}`, data])));
  const safe = rows.filter((r) => kinds.includes(r.kind)).map((r) => ({ ...r, data: r.data && KINDS[r.kind].read(r.id, r.data), broken: Boolean(r.data) })).filter((r) => r.data || !r.broken);
  const merged = merge(local, base, safe);
  for (const kind of new Set([...safe.map((r) => r.kind)])) KINDS[kind].write(new Map([...merged.next].filter(([key]) => key.startsWith(`${kind}/`)).map(([key, data]) => [key.slice(kind.length + 1), data])));
  base = merged.base; cursor = space.seq;
  const keep = () => update({ spaces: { ...saved().spaces, [space.id]: { cursor, base } } });
  if (rows.length || cursor !== known?.cursor) keep();
  if (!canWrite) return true;
  const now = new Map(kinds.flatMap((kind) => KINDS[kind].all().map(([id, data]) => [`${kind}/${id}`, data])));
  const todo = changes(now, base);
  for (let i = 0; i < todo.length; i += BATCH) {
    const part = todo.slice(i, i + BATCH), done = await cloud.push(space.id, cursor, part);
    if (!stillMe()) return true;
    if (done.error) return done.error !== 'stale' && done.error !== 'gone';
    cursor = done.seq; base = { ...base };
    for (const { kind, id, data } of part) if (data) base[`${kind}/${id}`] = fingerprint(data); else delete base[`${kind}/${id}`];
    keep();
  }
  return true;
}

/** quiet: only looking for news from others. This phone's own changes have asked for a full run themselves. */
async function run(quiet) {
  const me = cloud.session()?.email, stillMe = () => cloud.session()?.email === me;
  for (let tries = 0; tries < 4; tries++) {
    const info = await cloud.syncStart();
    if (!stillMe()) return;
    takeInfo(info);
    let done = true;
    if (info.personal && backup() === 'on' && !(quiet && info.personal.seq === saved().spaces[info.personal.id]?.cursor)) {
      done = await syncSpace(info.personal, info.household ? ['recipe', 'price', 'plan'] : ['recipe', 'price', 'plan', 'item'], info.plus, stillMe);
      if (done && info.plus && stillMe()) update({ at: new Date().toISOString() });
    }
    if (info.household && stillMe()) done = (await syncSpace(info.household, ['item'], info.household.active, stillMe)) && done;
    if (done) return;
  }
  throw new cloud.CloudError('failed');
}

let running = null, again = false, timer = null;
/** One at a time. Asking while one runs makes it run once more, so the newest change is always sent. */
export function syncNow(quiet = false) {
  // If the phone's storage didn't open, everything looks deleted. Never send that.
  if (!cloud.ready() || !cloud.session() || !store.persistent) return Promise.resolve();
  if (running) { again ||= !quiet; return running; }
  if (!quiet) clearTimeout(timer);
  running = (async () => {
    if (!quiet) report({ busy: true });
    let error = null;
    try { await run(quiet); while (again) { again = false; await run(); } } catch (e) { again = false; error = e.reason ?? 'failed'; if (!e.reason) console.warn(e); }
    report({ busy: false, error });
    if (error === 'offline') syncSoon(60000); // changes made without a connection go out once it is back
  })().finally(() => { running = null; });
  return running;
}
export function syncSoon(ms = 1500) { clearTimeout(timer); timer = setTimeout(() => syncNow(), ms); }

/** Turning backup on also accepts this account for what is on the phone. */
export function setBackup(on) {
  update(on ? { off: false, ...(saved().other && { user: null, other: false }) } : { off: true });
  if (on) syncNow();
}
/** After the account is deleted. */
export const forget = () => store.setSync(null);

/** Shared list: create, invite, join, leave, remove. Throws a CloudError whose reason has a text. */
export async function family(action, args) {
  // Not while a sync runs: its older answer about the household would undo this one.
  while (running) await running;
  const act = async () => {
    const info = await cloud.household(action, args), leaving = action === 'leave' && saved().household;
    if (leaving) update({ household: null, spaces: Object.fromEntries(Object.entries(saved().spaces).filter(([id]) => id !== leaving.id)) });
    takeInfo(info);
  };
  const acting = act();
  running = acting.catch(() => {}).finally(() => { running = null; });
  try { await acting; } finally { await running; syncNow(); }
}

/** Follows the household's list while it is on screen. Returns a function that stops it. */
export function follow() {
  syncNow(true);
  const every = setInterval(() => { if (household() && AppState.currentState === 'active') syncNow(true); }, LIVE_MS);
  return () => clearInterval(every);
}

/** Starts it all. Returns a function that stops it. */
export function start() {
  store.onEdit(() => { if (cloud.session()) syncSoon(); });
  syncNow();
  const sub = AppState.addEventListener('change', (s) => { if (s === 'active') syncNow(); });
  return () => { sub.remove(); store.onEdit(() => {}); clearTimeout(timer); };
}
