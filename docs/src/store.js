/**
 * On-device storage (IndexedDB), with everything kept in memory for instant reads.
 * To add login and sync later, replace `load` and `put`; no view touches the database.
 */
import { makeRecipe } from './lib/recipe.js';

const DB = 'kauha', VERSION = 1;
const state = { saved: new Map(), shopping: [], prices: [], shared: [], settings: { system: 'metric', youtubeKey: '', importServer: '', session: null, member: null, signingIn: '' }, draft: null };
let db = null;
export let persistent = true;

const wrap = (req) => new Promise((ok, no) => { req.onsuccess = () => ok(req.result); req.onerror = () => no(req.error); });

export async function load() {
  try {
    const open = indexedDB.open(DB, VERSION);
    open.onupgradeneeded = () => {
      open.result.createObjectStore('recipes', { keyPath: 'id' });
      open.result.createObjectStore('kv');
    };
    db = await wrap(open);
    db.onversionchange = () => db.close();
    const tx = db.transaction(['recipes', 'kv']);
    const [recipes, shopping, settings, draft, prices, shared] = await Promise.all([
      wrap(tx.objectStore('recipes').getAll()), ...['shopping', 'settings', 'draft', 'prices', 'shared'].map((k) => wrap(tx.objectStore('kv').get(k)))]);
    recipes.forEach((r) => state.saved.set(r.id, makeRecipe(r)));
    if (shopping) state.shopping = shopping;
    if (settings) Object.assign(state.settings, settings);
    state.draft = draft ?? null;
    if (prices) state.prices = prices;
    if (shared) state.shared = shared.map(makeRecipe);
  } catch (e) { console.error('Storage unavailable', e); db = null; persistent = false; }
}
let onError = () => {};
export const onSaveError = (fn) => { onError = fn; };
function put(store, fn) {
  if (!db) return Promise.resolve();
  return new Promise((ok) => {
    const fail = (e) => { console.error(e); onError(); ok(); };
    try {
      const tx = db.transaction(store, 'readwrite');
      tx.oncomplete = () => ok(); tx.onerror = tx.onabort = () => fail(tx.error);
      fn(tx.objectStore(store));
    } catch (e) { fail(e); }
  });
}

export const savedRecipes = () => [...state.saved.values()];
export const getSaved = (id) => state.saved.get(id) ?? null;
export function saveRecipe(r) {
  const recipe = { ...r, savedAt: r.savedAt ?? new Date().toISOString() };
  state.saved.set(recipe.id, recipe);
  navigator.storage?.persist?.().catch(() => {}); // ask the browser not to clear this under storage pressure
  return put('recipes', (s) => s.put(recipe));
}
export function removeRecipe(id) { state.saved.delete(id); return put('recipes', (s) => s.delete(id)); }

export const shopping = () => state.shopping;
export function setShopping(list) { state.shopping = list; return put('kv', (s) => s.put(list, 'shopping')); }
export const settings = () => state.settings;
export function setSetting(k, v) { state.settings = { ...state.settings, [k]: v }; return put('kv', (s) => s.put(state.settings, 'settings')); }
export const prices = () => state.prices;
export function setPrices(list) { state.prices = list; return put('kv', (s) => s.put(list, 'prices')); }
/** The shared library as last fetched. */
export const shared = () => state.shared;
export function setShared(list) { state.shared = list; return put('kv', (s) => s.put(list, 'shared')); }
/** The recipe being edited, kept so leaving the app does not lose it. */
export const draft = () => state.draft;
export function setDraft(d) { state.draft = d; return put('kv', (s) => (d ? s.put(d, 'draft') : s.delete('draft'))); }
