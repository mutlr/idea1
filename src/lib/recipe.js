import { byId, matchIngredient, normalise } from '../data/ingredients.js';
import { toGrams, UNITS } from './units.js';

export const SCHEMA_VERSION = 1;
export const MEAL_TYPES = ['breakfast', 'lunch', 'dinner', 'snack', 'dessert'];
export const CUISINES = ['finnish', 'american', 'chinese', 'french', 'greek', 'indian', 'italian', 'japanese', 'korean', 'mediterranean', 'mexican', 'middle-eastern', 'spanish', 'thai', 'vietnamese', 'other'];
export const DIETS = ['vegetarian', 'vegan', 'pescatarian', 'gluten-free', 'lactose-free', 'dairy-free'];

/** A version 4 UUID. Ids only have to be unique, not secret, so Math.random is enough. */
export const uid = () => 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => { const r = (Math.random() * 16) | 0; return (c === 'x' ? r : (r & 3) | 8).toString(16); });

/**
 * One ingredient line. `catalogueId` links to the catalogue, and later to store
 * products and prices. It is null for foods the catalogue does not know.
 */
export function ingredient({ name = '', nameFi = '', amount = null, unit = 'pcs', category = '', note = '', catalogueId } = {}) {
  const item = catalogueId ? byId.get(catalogueId) : catalogueId === null ? null : matchIngredient(name);
  return { id: uid(), catalogueId: item?.id ?? null, name: name || item?.name || '', nameFi: item?.nameFi ?? nameFi, amount, unit, category: item?.category ?? (category || 'other'), note };
}

/** Per-serving nutrition from the ingredient lines, with how many could be counted. */
export function estimateNutrition(ingredients, servings) {
  const sum = [0, 0, 0, 0];
  let counted = 0;
  for (const line of ingredients) {
    const item = byId.get(line.catalogueId);
    const g = toGrams(line.amount, line.unit, item);
    const free = item && item.per100.every((v) => v === 0);
    if (!item || (g == null && !free)) continue;
    counted++;
    item.per100.forEach((v, i) => { sum[i] += (v * (g ?? 0)) / 100; });
  }
  const [calories, protein, carbs, fat] = sum.map((v) => Math.round(v / Math.max(servings || 1, 1)));
  return { calories, protein, carbs, fat, estimated: true, counted, total: ingredients.length };
}

/** Diets the ingredients allow. Returns null if any is unknown: guessing "gluten-free" could harm someone. */
export function suggestDiets(ingredients) {
  if (!ingredients.length) return null;
  const has = new Set();
  for (const line of ingredients) {
    const item = byId.get(line.catalogueId);
    if (!item) return null;
    item.has.forEach((h) => has.add(h));
    // "cream" matches our lactose-free cream, but the recipe may mean the ordinary kind.
    if (item.has.includes('dairy') && !/la[ck]to/i.test(line.name) && normalise(line.name) !== normalise(item.name) && item.id !== 'parmesan') has.add('lactose');
  }
  const no = (...h) => h.every((x) => !has.has(x));
  return DIETS.filter((d) => ({
    // Parmesan, pesto and many blue cheeses are made with calf rennet.
    vegetarian: no('meat', 'fish', 'rennet'), vegan: no('meat', 'fish', 'dairy', 'egg', 'honey'), pescatarian: no('meat', 'rennet'),
    'gluten-free': no('gluten'), 'lactose-free': no('lactose'), 'dairy-free': no('dairy'),
  })[d]);
}

/** Fill in every field so views never have to check for missing ones. */
export function makeRecipe(r = {}) {
  return {
    schemaVersion: SCHEMA_VERSION,
    id: r.id ?? uid(),
    title: r.title ?? '',
    creator: { name: '', handle: '', ...r.creator },
    // type: sample | open | creator | import | caption | manual. demo marks simulated content.
    source: { type: 'manual', platform: '', url: '', demo: false, ...r.source },
    colour: r.colour ?? null,
    cuisine: r.cuisine ?? 'other',
    mealTypes: r.mealTypes ?? [],
    diets: r.diets ?? [],
    timeMinutes: r.timeMinutes ?? null,
    servings: r.servings ?? 2,
    ingredients: r.ingredients ?? [],
    steps: r.steps ?? [],
    nutrition: { calories: null, protein: null, carbs: null, fat: null, estimated: true, ...r.nutrition },
    createdAt: r.createdAt ?? new Date().toISOString(),
    savedAt: r.savedAt ?? null,
  };
}

/** Recipes that come with the app. A saved one is a bookmark, not the user's own recipe. */
export const isBuiltIn = (r) => ['sample', 'open'].includes(r.source.type);
export const isUnit = (u) => Object.prototype.hasOwnProperty.call(UNITS, u);
export const safeUrl = (u) => { try { const x = new URL(u); return /^https?:$/.test(x.protocol) ? x.href : ''; } catch { return ''; } };
