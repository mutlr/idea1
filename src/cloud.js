/** Accounts, the Plus plan, the shared library and the AI tools. Every call to the server is here. */
import * as Linking from 'expo-linking';
import config from './config.js';
import * as store from './store.js';
import { makeRecipe } from './lib/recipe.js';
import { timeLimit } from './lib/net.js';
import { dayAt } from './lib/plan.js';

export const ready = () => Boolean(config.url && config.key);
export const session = () => store.session();
export const member = () => (session() ? store.settings().member ?? null : null);
export const isPlus = (m = member()) => m?.plan === 'plus' && (!m.ends_at || new Date(m.ends_at) > new Date());

/** `reason` is a key that the views have a text for. */
export class CloudError extends Error { constructor(reason) { super(reason); this.reason = reason; } }

async function call(path, { method = 'GET', body, token = '', headers = {}, timeout = 15000 } = {}) {
  let res;
  try {
    res = await fetch(config.url + path, { method, credentials: 'omit', signal: timeLimit(timeout), body: body && JSON.stringify(body),
      headers: { apikey: config.key, ...(token && { authorization: `Bearer ${token}` }), ...(body && { 'content-type': 'application/json' }), ...headers } });
  } catch { throw new CloudError('offline'); }
  const data = await res.json().catch(() => null);
  if (!res.ok) throw Object.assign(new CloudError(data?.error_code ?? data?.error ?? (data?.code === 'P0001' ? data.message : 'failed')), { status: res.status });
  return data;
}

const keep = (s) => {
  store.setSession({ access: s.access_token, refresh: s.refresh_token, until: Date.now() + (s.expires_in ?? 3600) * 1000, email: s.user?.email ?? session()?.email ?? '' });
};
const forget = () => { store.setSession(null); store.setSetting('member', null); };

/** A valid token, renewed when it is about to run out. One renewal at a time: each renewal key works once. */
let renewing = null;
async function token() {
  const s = session();
  if (!s) throw new CloudError('signin');
  if (s.until - Date.now() > 60000) return s.access;
  renewing ??= call('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: s.refresh } }).then(keep)
    .catch(async (e) => { if (e.status >= 400 && e.status < 500 && e.status !== 429) { forget(); throw new CloudError('signin'); } throw e; })
    .finally(() => { renewing = null; });
  await renewing;
  return session().access;
}

/** The email's link opens the app at its Account screen: munchlore://account */
const home = () => Linking.createURL('account', { scheme: 'munchlore' });
export async function sendCode(email) {
  await call(`/auth/v1/otp?redirect_to=${encodeURIComponent(home())}`, { method: 'POST', body: { email, create_user: true } });
  store.setSetting('signingIn', email);
}
export async function useCode(code) {
  keep(await call('/auth/v1/verify', { method: 'POST', body: { type: 'email', email: store.settings().signingIn, token: code } }));
  store.setSetting('signingIn', '');
  await refreshMember().catch(() => {});
}
/** The email's link comes back with the sign-in after the #. Returns null if the address holds none. */
export async function takeSignInLink(url) {
  const p = new Map((url?.split('#')[1] ?? '').split('&').map((x) => x.split('=').map((v) => decodeURIComponent(v.replace(/\+/g, ' ')))));
  if (!p.has('access_token') && !p.has('error_code')) return null;
  const asked = store.settings().signingIn;
  if (!p.has('access_token') || !asked) return false;
  try {
    // Only the address that this phone asked for, so a stranger's link can't sign it in to their account.
    const user = await call('/auth/v1/user', { token: p.get('access_token') });
    if (user.email?.toLowerCase() !== asked.toLowerCase()) return false;
    keep({ access_token: p.get('access_token'), refresh_token: p.get('refresh_token'), expires_in: Number(p.get('expires_in')) || 3600, user });
    store.setSetting('signingIn', '');
    await refreshMember().catch(() => {});
    return true;
  } catch { return false; }
}
export async function signOut() {
  const s = session();
  forget();
  if (s) call('/auth/v1/logout?scope=local', { method: 'POST', token: s.access }).catch(() => {});
}
export async function deleteAccount() {
  await call('/rest/v1/rpc/delete_my_account', { method: 'POST', token: await token(), body: {} });
  forget();
}
export async function refreshMember() {
  const rows = await call('/rest/v1/memberships?select=plan,ends_at,editor', { token: await token() });
  store.setSetting('member', rows[0] ?? { plan: 'free' });
  return member();
}

/** The shared library, kept on the phone so that it opens at once and works offline. */
export async function refreshLibrary() {
  const rows = await call('/rest/v1/library_recipes?select=id,data&published=is.true&order=created_at.desc&limit=300');
  const list = rows.map((x) => makeRecipe({ ...x.data, id: `lib-${x.id}`, savedAt: null }));
  const changed = JSON.stringify(list) !== JSON.stringify(store.shared());
  if (changed) store.setShared(list);
  return changed;
}
/** Editors only; the server checks that too. Adding the same recipe again updates it. */
export async function addToLibrary(r) {
  const { id, savedAt, ...data } = r;
  await call('/rest/v1/library_recipes?on_conflict=id', { method: 'POST', token: await token(), body: { id, data }, headers: { prefer: 'resolution=merge-duplicates,return=minimal' } });
  await refreshLibrary();
}

const facts = (r) => ({
  id: r.id, title: r.title, creator: r.creator.name, minutes: r.timeMinutes, kcal: r.nutrition.calories, protein_g: r.nutrition.protein, carbs_g: r.nutrition.carbs, fat_g: r.nutrition.fat,
  cuisine: r.cuisine, meals: r.mealTypes, diets: r.diets, ingredients: r.ingredients.map((i) => i.name),
});
/** `recipes`: everything on this phone. The server already has the shared library. */
export async function aiSearch(query, recipes) {
  const body = { query, recipes: recipes.filter((r) => !r.id.startsWith('lib-')).slice(0, 200).map(facts) };
  const { results } = await call('/functions/v1/ai-search', { method: 'POST', token: await token(), body, timeout: 40000 });
  const find = (id) => recipes.find((r) => r.id === id) ?? store.shared().find((r) => r.id === id);
  if (results.some((x) => !find(x.id))) await refreshLibrary().catch(() => {}); // added since the app was opened
  return results.map((x) => ({ reason: x.reason, recipe: find(x.id) })).filter((x) => x.recipe);
}

/** The other AI tools. The server checks the plan and the daily limit, as for a search. */
const cook = async (body) => call('/functions/v1/ai-cook', { method: 'POST', token: await token(), body, timeout: 55000 });
/** `request`: { start, days, meals, goal, diets, wishes }. Returns which recipe goes where: [{ day, meal, id }] */
export async function aiPlan({ start, days, meals, goal, diets, wishes }, recipes) {
  const { picks } = await cook({ task: 'plan', days, weekday: dayAt(start).getDay(), meals, kcal: goal.kcal, protein_g: goal.protein, diets, wishes, recipes: recipes.filter((r) => !r.id.startsWith('lib-')).slice(0, 200).map(facts) });
  if (picks.some((p) => !recipes.some((r) => r.id === p.id))) await refreshLibrary().catch(() => {}); // added since the app was opened
  return picks;
}
export const aiRead = async (text) => (await cook({ task: 'read', text })).recipe;
export const aiSwap = (goal, r) => cook({ task: 'swap', goal, recipe: { title: r.title, servings: r.servings, diets: r.diets, ingredients: r.ingredients.map(({ name, amount, unit, note }) => ({ name, amount, unit, note })), steps: r.steps } });

/** Backup and sync; src/sync.js decides what to send. */
const rpc = async (name, body = {}) => call(`/rest/v1/rpc/${name}`, { method: 'POST', token: await token(), body, timeout: 30000 });
export async function syncStart() {
  const info = await rpc('sync_start');
  if (info.error) throw new CloudError(info.error);
  return info;
}
/** Everything that changed after number `after`, up to `until`. A phone that has nothing yet doesn't need the deletions. */
export async function pull(space, after, until) {
  const rows = [], PAGE = 500;
  for (let page, from = after; !page || page.length === PAGE; from = page.at(-1)?.seq) {
    page = await call(`/rest/v1/sync_rows?select=kind,id,data,seq&space=eq.${space}&seq=gt.${from}&seq=lte.${until}${after ? '' : '&data=not.is.null'}&order=seq&limit=${PAGE}`, { token: await token(), timeout: 30000 });
    rows.push(...page);
  }
  return rows;
}
export const push = (space, since, rows) => rpc('sync_push', { p_space: space, p_since: since, p_rows: rows });
/** action: create, invite, join, leave or remove. */
export async function household(action, args = {}) {
  const info = await rpc(`household_${action}`, args);
  if (info.error) throw new CloudError(info.error);
  return info;
}

/** Creators and their recipes. action: start, submit or withdraw. */
export async function creator(action, args = {}) {
  const info = await rpc(`creator_${action}`, args);
  if (info.error) throw new CloudError(info.error);
  return info;
}
/** Editors: what is waiting, after a decision if there is one. */
export async function review(decision) {
  const list = await (decision ? rpc('review_submission', decision) : rpc('review_list'));
  if (list.error) throw new CloudError(list.error);
  return list;
}
