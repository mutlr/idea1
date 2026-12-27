/** Accounts, the Plus plan, the shared library and AI search. Every call to the server is here. */
import config from './config.js';
import * as store from './store.js';
import { makeRecipe } from './lib/recipe.js';

export const ready = () => Boolean(config.url && config.key);
export const session = () => store.settings().session ?? null;
export const member = () => (session() ? store.settings().member ?? null : null);
export const isPlus = (m = member()) => m?.plan === 'plus' && (!m.ends_at || new Date(m.ends_at) > new Date());

/** `reason` is a key that the views have a text for. */
export class CloudError extends Error { constructor(reason) { super(reason); this.reason = reason; } }

async function call(path, { method = 'GET', body, token = '', headers = {}, timeout = 15000 } = {}) {
  let res;
  try {
    res = await fetch(config.url + path, { method, credentials: 'omit', signal: AbortSignal.timeout(timeout), body: body && JSON.stringify(body),
      headers: { apikey: config.key, ...(token && { authorization: `Bearer ${token}` }), ...(body && { 'content-type': 'application/json' }), ...headers } });
  } catch { throw new CloudError('offline'); }
  const data = await res.json().catch(() => null);
  if (!res.ok) throw Object.assign(new CloudError(data?.error_code ?? data?.error ?? 'failed'), { status: res.status });
  return data;
}

const keep = async (s) => {
  await store.setSetting('session', { access: s.access_token, refresh: s.refresh_token, until: Date.now() + (s.expires_in ?? 3600) * 1000, email: s.user?.email ?? session()?.email ?? '' });
};
const forget = async () => { await store.setSetting('session', null); await store.setSetting('member', null); };

/** A valid token, renewed when it is about to run out. One renewal at a time: each renewal key works once. */
let renewing = null;
async function token() {
  const s = session();
  if (!s) throw new CloudError('signin');
  if (s.until - Date.now() > 60000) return s.access;
  renewing ??= call('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: s.refresh } }).then(keep)
    .catch(async (e) => { if (e.status >= 400 && e.status < 500 && e.status !== 429) { await forget(); throw new CloudError('signin'); } throw e; })
    .finally(() => { renewing = null; });
  await renewing;
  return session().access;
}

const home = () => location.origin + location.pathname;
export async function sendCode(email) {
  await call(`/auth/v1/otp?redirect_to=${encodeURIComponent(home())}`, { method: 'POST', body: { email, create_user: true } });
  await store.setSetting('signingIn', email);
}
export async function useCode(code) {
  await keep(await call('/auth/v1/verify', { method: 'POST', body: { type: 'email', email: store.settings().signingIn, token: code } }));
  await store.setSetting('signingIn', '');
  await refreshMember().catch(() => {});
}
/** The link in the email comes back to the app with the sign-in in the address. Returns true if it was one. */
export async function takeSignInLink(hash) {
  const p = new URLSearchParams(hash.replace(/^#\/?/, ''));
  if (!p.has('access_token') && !p.has('error_code')) return null;
  const asked = store.settings().signingIn;
  if (!p.has('access_token') || !asked) return false;
  try {
    // Only the address that this phone asked for, so a stranger's link can't sign it in to their account.
    const user = await call('/auth/v1/user', { token: p.get('access_token') });
    if (user.email?.toLowerCase() !== asked.toLowerCase()) return false;
    await keep({ access_token: p.get('access_token'), refresh_token: p.get('refresh_token'), expires_in: Number(p.get('expires_in')) || 3600, user });
    await store.setSetting('signingIn', '');
    await refreshMember().catch(() => {});
    return true;
  } catch { return false; }
}
export async function signOut() {
  const s = session();
  await forget();
  if (s) call('/auth/v1/logout?scope=local', { method: 'POST', token: s.access }).catch(() => {});
}
export async function deleteAccount() {
  await call('/rest/v1/rpc/delete_my_account', { method: 'POST', token: await token(), body: {} });
  await forget();
}
export async function refreshMember() {
  const rows = await call('/rest/v1/memberships?select=plan,ends_at,editor', { token: await token() });
  await store.setSetting('member', rows[0] ?? { plan: 'free' });
  return member();
}

/** The shared library, kept on the phone so that it opens at once and works offline. */
export async function refreshLibrary() {
  const rows = await call('/rest/v1/library_recipes?select=id,data&published=is.true&order=created_at.desc&limit=300');
  const list = rows.map((x) => makeRecipe({ ...x.data, id: `lib-${x.id}`, savedAt: null }));
  const changed = JSON.stringify(list) !== JSON.stringify(store.shared());
  if (changed) await store.setShared(list);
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
