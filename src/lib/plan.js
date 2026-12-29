/** The weekly meal plan. The AI only picks recipes; portions, sums and gaps are worked out here. Pure functions. */
import { addRecipe } from './shopping.js';
import { uid } from './recipe.js';

export const PLAN_MEALS = ['breakfast', 'lunch', 'dinner', 'snack'];
const PORTIONS = [0.5, 1, 1.5, 2];
const ALSO = { breakfast: ['breakfast'], lunch: ['lunch', 'dinner'], dinner: ['dinner', 'lunch'], snack: ['snack', 'dessert'] };

const pad = (n) => String(n).padStart(2, '0');
/** A calendar day as 2026-12-28, in the phone's own time zone. */
export const dayKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const dayAt = (key, add = 0) => { const [y, m, d] = key.split('-').map(Number); return new Date(y, m - 1, d + add); };

const suits = (r, meal) => !r.mealTypes.length || ALSO[meal].some((m) => r.mealTypes.includes(m));
export const allowed = (recipes, diets) => recipes.filter((r) => r.ingredients.length && diets.every((d) => r.diets.includes(d)));

/** Recipes for one meal: the ones made for it first, then those used least in the plan. */
export function choices(recipes, meal, { used = [], diets = [] } = {}) {
  const times = (r) => used.filter((id) => id === r.id).length;
  const exact = (r) => (r.mealTypes.includes(meal) ? 0 : 1);
  return allowed(recipes, diets).filter((r) => suits(r, meal)).sort((a, b) => times(a) - times(b) || exact(a) - exact(b) || a.title.localeCompare(b.title));
}

export function dayTotals(meals, find) {
  const sum = { kcal: 0, protein: 0, unknown: 0 };
  for (const m of meals) {
    const n = find(m.recipeId)?.nutrition;
    if (n?.calories == null || n.protein == null) sum.unknown++;
    sum.kcal += (n?.calories ?? 0) * m.portions; sum.protein += (n?.protein ?? 0) * m.portions;
  }
  return { kcal: Math.round(sum.kcal), protein: Math.round(sum.protein), unknown: sum.unknown };
}

/** Portion sizes that bring the day closest to the goals. Meals without nutrition stay at one portion. */
export function balance(meals, find, goal) {
  if (!goal.kcal && !goal.protein) return meals.map((m) => ({ ...m, portions: 1 }));
  let best = null;
  const score = (tried) => {
    const t = dayTotals(tried, find);
    return (goal.kcal ? (Math.abs(t.kcal - goal.kcal) / goal.kcal) * 2 : 0)
      + (goal.protein ? Math.max(0, goal.protein - t.protein) / goal.protein * 2 + Math.max(0, t.protein - goal.protein) / goal.protein * 0.2 : 0)
      + tried.reduce((s, m) => s + Math.abs(m.portions - 1), 0) * 0.03;
  };
  const walk = (i, tried) => {
    if (i === meals.length) { const s = score(tried); if (!best || s < best.s - 1e-9) best = { s, tried }; return; }
    const n = find(meals[i].recipeId)?.nutrition;
    for (const p of n?.calories == null || n.protein == null ? [1] : PORTIONS) walk(i + 1, [...tried, { ...meals[i], portions: p }]);
  };
  walk(0, []);
  return best.tried;
}

/** Turns the AI's picks into a full plan. A meal it left out, or filled with something unusable, gets a recipe from here. */
export function buildPlan(picks, recipes, { start, days, meals, goal, people, diets }) {
  const ok = new Map(allowed(recipes, diets).map((r) => [r.id, r])), find = (id) => ok.get(id), used = [];
  const picked = (d, meal) => picks.find((p) => p.day === d + 1 && p.meal === meal && ok.has(p.id))?.id;
  const chosen = Array.from({ length: days }, (_, d) => Object.fromEntries(meals.map((m) => [m, picked(d, m)])));
  chosen.forEach((day) => used.push(...Object.values(day).filter(Boolean)));
  for (const day of chosen) for (const meal of meals) {
    if (day[meal]) continue;
    const options = choices(recipes, meal, { used, diets }), today = Object.values(day);
    const fresh = options.filter((o) => !today.includes(o.id)), uses = (o) => used.filter((id) => id === o.id).length;
    // Among the ones used least, take the first with enough protein for its calories.
    const equal = fresh.filter((o) => uses(o) === uses(fresh[0]) && o.mealTypes.includes(meal) === fresh[0].mealTypes.includes(meal));
    const r = (goal.kcal && goal.protein && equal.find((o) => o.nutrition.protein / o.nutrition.calories >= goal.protein / goal.kcal)) || fresh[0] || options[0];
    if (r) { day[meal] = r.id; used.push(r.id); }
  }
  return {
    start, people, goal, diets, listed: false,
    days: chosen.map((day) => balance(meals.filter((m) => day[m]).map((meal) => ({ id: uid(), meal, recipeId: day[meal], title: find(day[meal]).title, portions: 1 })), find, goal)),
  };
}

const servingsOf = (plan) => { const n = {}; for (const m of plan.days.flat()) n[m.recipeId] = (n[m.recipeId] ?? 0) + m.portions * plan.people; return n; };
/** Servings of each recipe that went on the shopping list. Earlier versions kept only true or false. */
const listedOf = (plan) => (plan.listed === true ? servingsOf(plan) : plan.listed || {});
/** What a list that already has part of the plan still needs, and whether it now has food for meals that were taken out. */
export function unlisted(plan) {
  const want = servingsOf(plan), has = listedOf(plan);
  return { more: Object.fromEntries(Object.entries(want).map(([id, n]) => [id, n - (has[id] ?? 0)]).filter(([, n]) => n > 0.01)), extra: Object.entries(has).some(([id, n]) => n > (want[id] ?? 0) + 0.01) };
}
const change = (plan, day, meals) => ({ ...plan, listed: plan.listed ? listedOf(plan) : false, days: plan.days.map((d, i) => (i === day ? meals : d)) });
/** Another recipe for one meal. The day's portions are worked out again. */
export const changeMeal = (plan, day, id, r, find) => change(plan, day, balance(plan.days[day].map((m) => (m.id === id ? { ...m, recipeId: r.id, title: r.title } : m)), find, plan.goal));
export const setPortions = (plan, day, id, portions) => change(plan, day, plan.days[day].map((m) => (m.id === id ? { ...m, portions } : m)));
export const removeMeal = (plan, day, id) => change(plan, day, plan.days[day].filter((m) => m.id !== id));

/** The plan's ingredients on the shopping list, without what the plan put there before. `missing` names recipes that are gone from the phone; `listed` goes in the plan. */
export function planToList(list, plan, find) {
  const { more } = unlisted(plan), has = listedOf(plan), listed = { ...has };
  for (const [id, n] of Object.entries(more)) listed[id] = (has[id] ?? 0) + n;
  return {
    list: Object.entries(more).filter(([id]) => find(id)).reduce((l, [id, n]) => addRecipe(l, find(id), n), list),
    missing: [...new Set(plan.days.flat().filter((m) => !find(m.recipeId)).map((m) => m.title))], listed,
  };
}
