/**
 * Bringing two copies of the same things together. Pure functions, so they can be tested without a server.
 * `base` holds a short fingerprint of each thing as it was when phone and server last agreed. Comparing with it shows
 * which side changed, and that something missing here was deleted rather than never seen.
 */
import { CATEGORIES } from '../data/ingredients.js';
import { isUnit, uid } from './recipe.js';

// Postgres can't store a zero character or half an emoji, which cut-off captions can contain.
const clean = (s) => s.replace(/\u0000/g, '').replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(^|[^\uD800-\uDBFF])[\uDC00-\uDFFF]/g, '$1');
/** The same data always gives the same text: the server does not keep the order of fields. */
export const canonical = (v) => JSON.stringify(v, (_, x) => (typeof x === 'string' ? clean(x) : x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, x[k]])) : x));
export function fingerprint(v) {
  const s = canonical(v);
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}

/** What to do when both sides changed the same thing. Returns [what to keep, an extra copy if any]. */
function settle(kind, mine, theirs) {
  // Nobody's writing is lost: this phone's version of a recipe becomes a second recipe.
  if (kind === 'recipe') return [theirs, { ...mine, id: uid() }];
  // Ticked by one and changed by the other: it is in someone's basket, so don't buy it twice.
  if (kind === 'item') return [{ ...mine, checked: mine.checked || theirs.checked }];
  if (kind === 'price') return [mine.date > theirs.date ? mine : theirs];
  return [mine];
}

/**
 * @param local Map of "kind/id" to data, as on this phone
 * @param rows what changed on the server: { kind, id, data }, with data null for something deleted
 * @returns the new contents of this phone and the new base
 */
export function merge(local, base, rows) {
  const next = new Map(local), agreed = { ...base };
  for (const { kind, id, data } of rows) {
    const key = `${kind}/${id}`, mine = next.get(key);
    const theirs = data ? fingerprint(data) : undefined, here = mine ? fingerprint(mine) : undefined, before = base[key];
    if (theirs) agreed[key] = theirs; else delete agreed[key];
    if (here === theirs) continue;
    if (here === before || !mine) { if (data) next.set(key, data); else next.delete(key); } // only the server changed, or a change beats a deletion
    else if (data) {
      const [keep, copy] = settle(kind, mine, data);
      next.set(key, keep);
      if (copy) next.set(`${kind}/${copy.id}`, copy);
    }
  }
  return { next, base: agreed };
}
/** What the server still has to hear: { kind, id, data }, with data null for something deleted here. */
export function changes(local, base) {
  const row = (key, data) => { const at = key.indexOf('/'); return { kind: key.slice(0, at), id: key.slice(at + 1), data }; };
  return [
    ...[...local].filter(([key, data]) => fingerprint(data) !== base[key]).map(([key, data]) => row(key, JSON.parse(canonical(data)))),
    ...Object.keys(base).filter((key) => !local.has(key)).map((key) => row(key, null)),
  ];
}

const text = (v, max) => (typeof v === 'string' ? v.slice(0, max) : '');
/** A shopping list line from someone else's phone. Null if it can't be shown. */
export function readItem(id, d) {
  if (!text(d?.name, 1)) return null;
  return {
    id, catalogueId: typeof d.catalogueId === 'string' ? d.catalogueId : null, name: text(d.name, 200), nameFi: text(d.nameFi, 200),
    amount: Number.isFinite(d.amount) ? d.amount : null, unit: isUnit(d.unit) ? d.unit : 'pcs', category: CATEGORIES.includes(d.category) ? d.category : 'other',
    checked: d.checked === true, recipes: Array.isArray(d.recipes) ? d.recipes.filter((x) => typeof x === 'string').slice(0, 50) : [],
  };
}
/** Two phones can each have added a price for the same food and store. Every phone keeps the same one: the newest. */
export function onePricePerStore(prices) {
  const best = new Map();
  for (const p of prices) {
    const key = JSON.stringify([p.key, p.chain, p.store]), old = best.get(key);
    if (!old || p.date > old.date || (p.date === old.date && p.id > old.id)) best.set(key, p);
  }
  return prices.filter((p) => best.get(JSON.stringify([p.key, p.chain, p.store])) === p);
}
