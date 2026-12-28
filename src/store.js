/**
 * Everything the app remembers. Reads are instant, from memory; each change is written to the phone at once.
 * Screens call useStore() to redraw when something changes. src/sync.js copies it to the server, and is told of each edit.
 */
import { useSyncExternalStore } from 'react';
import * as storage from './storage';
import { makeRecipe } from './lib/recipe.js';

const state = { saved: new Map(), shopping: [], prices: [], shared: [], draft: null, plan: null, session: null, sync: null, settings: { system: 'metric', member: null, signingIn: '' } };
export let persistent = true;
let version = 0, onError = () => {}, edited = () => {};
const listeners = new Set();
export const changed = () => { version++; listeners.forEach((f) => f()); };
const subscribe = (f) => { listeners.add(f); return () => listeners.delete(f); };
export const useStore = () => useSyncExternalStore(subscribe, () => version, () => version);
export const onSaveError = (fn) => { onError = fn; };
/** Called after the person changes something that is synced, but not after a sync wrote it. */
export const onEdit = (fn) => { edited = fn; };

const read = (key) => { const v = storage.get(key); return v ? JSON.parse(v) : null; };
function write(key, value) {
  try { if (value == null) storage.remove(key); else storage.set(key, JSON.stringify(value)); } catch (e) { console.warn(e); onError(); }
  changed();
}
export function load() {
  try {
    for (const key of storage.keys()) if (key.startsWith('recipe:')) { const r = makeRecipe(read(key)); state.saved.set(r.id, r); }
    state.shopping = read('shopping') ?? [];
    state.prices = read('prices') ?? [];
    state.shared = (read('shared') ?? []).map(makeRecipe);
    state.draft = read('draft');
    state.sync = read('sync');
    state.plan = read('plan');
    const { youtubeKey, ...settings } = read('settings') ?? {};
    Object.assign(state.settings, settings);
    if (youtubeKey !== undefined) write('settings', state.settings); // earlier versions kept a YouTube key
  } catch (e) { console.warn('Storage unavailable', e); persistent = false; }
  // The key that protects the sign-in can be lost, for example when a phone is restored: then sign in again.
  try {
    const access = storage.secret.get('access'), rest = storage.secret.get('session');
    if (access && rest) state.session = { access, ...JSON.parse(rest) };
  } catch (e) { console.warn(e); }
}

export const savedRecipes = () => [...state.saved.values()];
export const getSaved = (id) => state.saved.get(id) ?? null;
export function saveRecipe(r) {
  const recipe = { ...r, savedAt: r.savedAt ?? new Date().toISOString() };
  state.saved.set(recipe.id, recipe);
  write(`recipe:${recipe.id}`, recipe); edited();
}
export function removeRecipe(id) { state.saved.delete(id); write(`recipe:${id}`, null); edited(); }
/** For a sync: the saved recipes become exactly these. */
export function replaceRecipes(list) {
  const before = state.saved;
  state.saved = new Map(list.map((r) => [r.id, r]));
  for (const id of before.keys()) if (!state.saved.has(id)) write(`recipe:${id}`, null);
  for (const r of list) if (before.get(r.id) !== r) write(`recipe:${r.id}`, r);
}
/** What the last sync agreed on; see src/sync.js. */
export const sync = () => state.sync;
export function setSync(v) { state.sync = v; write('sync', v); }

export const shopping = () => state.shopping;
export function setShopping(list, synced) { state.shopping = list; write('shopping', list); if (!synced) edited(); }
export const prices = () => state.prices;
export function setPrices(list, synced) { state.prices = list; write('prices', list); if (!synced) edited(); }
export const settings = () => state.settings;
export function setSetting(k, v) { state.settings = { ...state.settings, [k]: v }; write('settings', state.settings); }
/** The shared library as last fetched. */
export const shared = () => state.shared;
export function setShared(list) { state.shared = list; write('shared', list); }
/** The recipe being edited, kept so leaving the app does not lose it. */
export const draft = () => state.draft;
export function setDraft(d) { state.draft = d; write('draft', d); }

/** The weekly meal plan, as made by lib/plan.js. `synced`: it came from the user's backup, not from this phone. */
export const plan = () => state.plan;
export function setPlan(p, synced) { state.plan = p; write('plan', p); if (!synced) edited(); }

export const session = () => state.session;
/** The token is stored on its own, because encrypted storage prefers short values. */
export function setSession(s) {
  state.session = s;
  try {
    const { access, ...rest } = s ?? {};
    storage.secret.set('access', access ?? null);
    storage.secret.set('session', s ? JSON.stringify(rest) : null);
  } catch (e) { console.warn(e); }
  changed();
}
