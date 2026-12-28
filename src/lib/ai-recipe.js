/** Turns the AI's answers into recipes. Foods, nutrition and diets come from the app's own food list, never from the AI. */
import { matchIngredient } from '../data/ingredients.js';
import { estimateNutrition, ingredient, makeRecipe, suggestDiets, uid } from './recipe.js';

const line = ({ name, food, amount, unit, note }) => ingredient({ name, amount, unit, note, catalogueId: matchIngredient(name)?.id ?? matchIngredient(food)?.id ?? null });
const FACTS = ['calories', 'protein', 'carbs', 'fat'];

/** A draft for the editor, from the server's `read` answer. */
export function recipeFromAi(a, { url = '', platform = '', title = '', creator = '' } = {}) {
  const ingredients = a.ingredients.map(line), servings = a.servings ?? 2, est = estimateNutrition(ingredients, servings);
  const by = creator || a.creator, stated = a.kcal != null || a.protein_g != null;
  return makeRecipe({
    title: title || a.title, creator: { name: by, handle: by.startsWith('@') ? by : '' }, source: { type: 'caption', platform, url, demo: false },
    servings, timeMinutes: a.minutes, cuisine: a.cuisine, mealTypes: a.meals, ingredients, steps: a.steps, diets: suggestDiets(ingredients) ?? [],
    nutrition: stated ? { calories: a.kcal ?? est.calories, protein: a.protein_g ?? est.protein, carbs: a.carbs_g ?? est.carbs, fat: a.fat_g ?? est.fat, estimated: false } : est.counted ? est : {},
  });
}

/**
 * The recipe with its swaps, as a new recipe, and what the change does.
 * `nutrition` is null when a swapped food isn't in the food list. `lactoseFree` is null when that can't be confirmed.
 */
export function applySwaps(r, { swaps, steps }, title) {
  const changes = swaps.map((s) => ({ from: r.ingredients[s.n], to: line(s), reason: s.reason }));
  const ingredients = r.ingredients.map((i) => changes.find((c) => c.from === i)?.to ?? { ...i, id: uid() });
  const counted = changes.every((c) => [c.from, c.to].every((i) => estimateNutrition([i], 1).counted));
  const before = estimateNutrition(r.ingredients, r.servings), after = estimateNutrition(ingredients, r.servings);
  // The difference is added to the recipe's own figures, which may come from its creator.
  const nutrition = counted && r.nutrition.calories != null && r.nutrition.protein != null
    ? { ...Object.fromEntries(FACTS.map((k) => [k, r.nutrition[k] == null ? null : Math.max(0, r.nutrition[k] + after[k] - before[k])])), estimated: true } : null;
  const diets = suggestDiets(ingredients);
  const recipe = makeRecipe({
    ...r, id: uid(), title, source: { ...r.source, type: 'manual', demo: false }, ingredients, savedAt: null, createdAt: undefined, diets: diets ?? [],
    steps: r.steps.map((text, n) => steps.find((s) => s.n === n)?.text ?? text), nutrition: nutrition ?? (after.counted === after.total ? after : { calories: null, protein: null, carbs: null, fat: null }),
  });
  return { recipe, changes, changedSteps: steps.map((s) => s.n), nutrition, lactoseFree: diets ? diets.includes('lactose-free') : null };
}
