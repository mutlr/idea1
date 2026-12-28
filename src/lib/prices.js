/** Prices the user types in, and what they mean for a recipe or shopping list. Pure functions. */
import { byId, normalise } from '../data/ingredients.js';
import { toGrams, UNITS } from './units.js';
import { uid } from './recipe.js';
import { t } from '../i18n/index.js';

/** The chains, and their own public search pages. When a price feed arrives, it adds records with source: 'feed'. */
export const CHAINS = {
  k: { name: 'K-Ruoka', search: (q) => `https://www.k-ruoka.fi/kauppa/tuotehaku?haku=${encodeURIComponent(q)}` },
  s: { name: 'S-kaupat', search: (q) => `https://www.s-kaupat.fi/hakutulokset?queryString=${encodeURIComponent(q)}` },
  lidl: { name: 'Lidl', search: (q) => `https://www.lidl.fi/q/search?q=${encodeURIComponent(q)}` },
  other: { name: null, search: null },
};
export const storeName = (p) => p.store || CHAINS[p.chain]?.name || t('price.other');
export const OLD_AFTER_DAYS = 30;

export const priceKey = (i) => i.catalogueId ?? `text:${normalise(i.name)}`;
export const isOld = (p, now = Date.now()) => now - new Date(p.date).getTime() > OLD_AFTER_DAYS * 864e5;
export const pricesFor = (prices, item) => prices.filter((p) => p.key === priceKey(item));

/** One price per food and store: a new one replaces the old. */
export function addPrice(prices, item, { chain, store, price, amount, unit }) {
  const p = { id: uid(), key: priceKey(item), name: item.name, chain, store, price, amount, unit, date: new Date().toISOString(), source: 'user' };
  return [...prices.filter((x) => !(x.key === p.key && x.chain === chain && x.store === store)), p];
}

/** How much of a pack is needed, as a number of packs. Null when the units can't be compared. */
export function packsNeeded(item, p) {
  if (item.amount == null) return null;
  const a = UNITS[item.unit], b = UNITS[p.unit];
  if (!a || !b || !(p.amount > 0)) return null;
  if (a.family === b.family) return (item.amount * a.base) / (p.amount * b.base);
  const food = byId.get(item.catalogueId);
  const need = toGrams(item.amount, item.unit, food), has = toGrams(p.amount, p.unit, food);
  return need == null || !has ? null : need / has;
}
/** used: the share of the pack a recipe uses. buy: whole packs, as the till charges. */
export function cost(item, p) {
  // No amount ("salt, to taste") still means buying one pack.
  const packs = item.amount == null ? null : packsNeeded(item, p);
  if (item.amount == null) return { used: null, buy: p.price };
  return packs == null ? null : { used: packs * p.price, buy: Math.max(1, Math.ceil(packs - 0.02)) * p.price };
}
/** The store where buying this item costs least. */
export function cheapest(prices, item) {
  return pricesFor(prices, item).map((p) => ({ p, ...cost(item, p) })).filter((x) => x.buy != null).sort((a, b) => a.buy - b.buy)[0] ?? null;
}

/** Total per store, always with how many items it covers, so a partial sum is never taken for the whole. */
export function storeTotals(prices, items) {
  const stores = new Map();
  for (const item of items) for (const p of pricesFor(prices, item)) {
    const c = cost(item, p);
    if (!c) continue;
    const key = `${p.chain}|${p.store}`;
    const s = stores.get(key) ?? { chain: p.chain, store: p.store, total: 0, count: 0, old: false };
    s.total += c.buy; s.count++; s.old ||= isOld(p);
    stores.set(key, s);
  }
  return [...stores.values()].map((s) => ({ ...s, of: items.length })).sort((a, b) => b.count - a.count || a.total - b.total);
}

/** What one serving costs, counting only the share of each pack that is used. */
export function recipeCost(prices, recipe) {
  let total = 0, count = 0, old = false;
  const items = recipe.ingredients.filter((i) => !byId.get(i.catalogueId)?.notBought && i.amount != null);
  for (const i of items) {
    const best = pricesFor(prices, i).map((p) => ({ p, ...cost(i, p) })).filter((x) => x.used != null).sort((a, b) => a.used - b.used)[0];
    if (best) { total += best.used; count++; old ||= isOld(best.p); }
  }
  return { perServing: total / recipe.servings, count, of: items.length, old };
}

/**
 * Where the whole list costs least. Stores are compared only on items priced in every one of them, because a store
 * with fewer prices would otherwise look cheaper. Stores with too few prices are left out of the comparison.
 */
export function compareStores(prices, items) {
  const stores = new Map();
  for (const item of items) for (const p of pricesFor(prices, item)) {
    const c = cost(item, p);
    if (!c) continue;
    const key = `${p.chain}|${p.store}`, s = stores.get(key) ?? { key, chain: p.chain, store: p.store, buy: new Map(), old: false };
    s.buy.set(item.id, c.buy); s.old ||= isOld(p);
    stores.set(key, s);
  }
  const all = [...stores.values()].sort((a, b) => b.buy.size - a.buy.size);
  const shared = (list) => items.filter((i) => list.every((s) => s.buy.has(i.id)));
  let compared = all;
  while (compared.length > 1 && shared(compared).length * 2 < compared[0].buy.size) compared = compared.slice(0, -1);
  const common = compared.length > 1 ? shared(compared) : [];
  const row = (s) => ({ ...s, total: common.reduce((n, i) => n + s.buy.get(i.id), 0), missing: items.filter((i) => !s.buy.has(i.id)) });
  const ranked = compared.map(row).sort((a, b) => a.total - b.total || b.buy.size - a.buy.size);
  const few = common.length ? all.filter((s) => !compared.includes(s)).map(row) : [];
  if (!common.length) return { ranked: [], few: all.map(row), common: 0, of: items.length, saving: 0, split: null };
  // Buying each item where it is cheapest, if that beats one store.
  const picks = common.map((i) => ranked.reduce((a, b) => (b.buy.get(i.id) < a.buy.get(i.id) - 0.001 ? b : a)));
  const splitTotal = common.reduce((n, i, k) => n + picks[k].buy.get(i.id), 0), saves = ranked[0].total - splitTotal;
  return { ranked, few, common: common.length, of: items.length, saving: ranked[1].total - ranked[0].total, split: saves > 0.005 ? { saves, stores: ranked.filter((s) => picks.includes(s)) } : null };
}
