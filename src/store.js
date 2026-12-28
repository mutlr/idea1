/**
 * Everything the app remembers. Reads are instant, from memory; each change is written to the phone at once.
 * Screens call useStore() to redraw when something changes. To sync between phones later, change only this file.
 */
import { useSyncExternalStore } from 'react';
import * as storage from './storage';
import { makeRecipe } from './lib/recipe.js';

const state = { saved: new Map(), shopping: [], prices: [], shared: [], draft: null, plan: null, session: null, settings: { system: 'metric', youtubeKey: '', member: null, signingIn: '' } };
export let persistent = true;
let version = 0, onError = () => {};
const listeners = new Set();
const changed = () => { version++; listeners.forEach((f) => f()); };
const subscribe = (f) => { listeners.add(f); return () => listeners.delete(f); };
export const useStore = () => useSyncExternalStore(subscribe, () => version, () => version);
export const onSaveError = (fn) => { onError = fn; };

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
    state.plan = read('plan');
    Object.assign(state.settings, read('settings'));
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
  write(`recipe:${recipe.id}`, recipe);
}
export function removeRecipe(id) { state.saved.delete(id); write(`recipe:${id}`, null); }

export const shopping = () => state.shopping;
export function setShopping(list) { state.shopping = list; write('shopping', list); }
export const prices = () => state.prices;
export function setPrices(list) { state.prices = list; write('prices', list); }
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
export function setPlan(p, synced) { state.plan = p; write('plan', p); }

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
