/** Shopping list logic. Pure functions, so it can be tested without a browser. */
import { byId, matchIngredient, normalise } from '../data/ingredients.js';
import { toGrams, UNITS } from './units.js';
import { uid } from './recipe.js';

const replaceAt = (list, at, v) => list.map((x, i) => (i === at ? v : x));
const keyOf = (i) => i.catalogueId ?? `text:${normalise(i.name)}`;

/** Add two amounts of the same food, or return null if they cannot be added. */
function add(a, b) {
  if (b.amount == null) return { amount: a.amount, unit: a.unit };
  if (a.amount == null) return { amount: b.amount, unit: b.unit };
  const ua = UNITS[a.unit], ub = UNITS[b.unit];
  if (ua.family === ub.family) {
    return a.unit === b.unit ? { amount: a.amount + b.amount, unit: a.unit } : { amount: a.amount + (b.amount * ub.base) / ua.base, unit: a.unit };
  }
  const item = byId.get(a.catalogueId);
  const ga = toGrams(a.amount, a.unit, item), gb = toGrams(b.amount, b.unit, item);
  if (ga == null || gb == null) return null;
  // Keep countable units when there are any: "3 onions" is easier to buy than "330 g".
  for (const u of [a.unit, b.unit]) if (u === 'pcs' && item?.units.pcs) return { amount: (ga + gb) / item.units.pcs, unit: 'pcs' };
  return { amount: ga + gb, unit: 'g' };
}

/** Merge one entry into the list. Ticked items are left alone: they are already in the basket. */
export function addItem(list, entry) {
  const item = { id: uid(), catalogueId: null, name: '', nameFi: '', amount: null, unit: 'pcs', category: 'other', checked: false, recipes: [], ...entry };
  if (!item.checked) for (let i = 0; i < list.length; i++) {
    const old = list[i];
    if (old.checked || old.id === item.id || keyOf(old) !== keyOf(item)) continue;
    const sum = add(old, item);
    if (sum) return replaceAt(list, i, { ...old, ...sum, recipes: [...new Set([...old.recipes, ...item.recipes])] });
  }
  return [...list, item];
}

export function addRecipe(list, recipe, servings) {
  const k = servings / recipe.servings;
  return recipe.ingredients.filter((i) => !byId.get(i.catalogueId)?.notBought).reduce((l, i) => addItem(l, {
    catalogueId: i.catalogueId, name: i.name, nameFi: i.nameFi, category: i.category, unit: i.unit,
    amount: i.amount == null ? null : i.amount * k, recipes: [recipe.title],
  }), list);
}

export function toggle(list, id) {
  const item = list.find((i) => i.id === id);
  if (!item) return list; // someone else just removed it from the shared list
  const next = { ...item, checked: !item.checked };
  return next.checked ? list.map((i) => (i.id === id ? next : i)) : addItem(list.filter((i) => i.id !== id), next);
}

export function editItem(list, id, changes) {
  const old = list.find((i) => i.id === id);
  if (!old) return list;
  const next = { ...old, ...changes };
  if (changes.name && changes.name !== old.name) {
    const m = matchIngredient(changes.name);
    next.catalogueId = m?.id ?? null;
    next.nameFi = m?.nameFi ?? '';
  }
  const at = list.findIndex((i) => i.id === id);
  const others = list.filter((i) => i.id !== id);
  const merged = addItem(others, next);
  return merged.length > others.length ? replaceAt(list, at, next) : merged;
}

/** Undo for removing: puts back what went missing, and keeps what others added to a shared list meanwhile. */
export function putBack(now, before, removed) {
  const ids = new Set(now.map((i) => i.id)), back = before.filter((i) => ids.has(i.id) || removed.has(i.id));
  const known = new Set(back.map((i) => i.id)), current = new Map(now.map((i) => [i.id, i]));
  return [...back.map((i) => current.get(i.id) ?? i), ...now.filter((i) => !known.has(i.id))];
}

/** Undo for adding: takes back only what was added. What changed since then, by anyone, stays as it is now. */
export function takeBack(now, before, after) {
  const old = new Map(before.map((i) => [i.id, i])), added = new Map(after.filter((i) => old.get(i.id) !== i).map((i) => [i.id, i]));
  return now.flatMap((i) => {
    const mine = added.get(i.id), was = old.get(i.id);
    if (!mine) return [i];
    if (i === mine || (i.amount === mine.amount && i.unit === mine.unit && i.name === mine.name && i.checked === mine.checked)) return was ? [was] : [];
    return [i];
  });
}
