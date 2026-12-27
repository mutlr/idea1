/** Plain-English search. Rules only: no network and no AI, so it works offline. */
import { normalise, byId } from '../data/ingredients.js';
import { foodsIn } from '../data/foods.js';
import { CUISINES, MEAL_TYPES } from './recipe.js';

export const HIGH_PROTEIN = 30, LOW_CALORIE = 450, LOW_CARB = 30, QUICK = 30;
const N = String.raw`(\d+(?:[.,]\d+)?)`;
const CAL = String.raw`(?:k?cals?|calories?)`;
const MIN = String.raw`(?:minutes?|mins?|m)\b`;
const LESS = String.raw`(?:under|below|less than|fewer than|max(?:imum)?(?: of)?|up to|at most|no more than|within|<=?|in)`;
const MORE = String.raw`(?:over|above|more than|at least|min(?:imum)?(?: of)?|>=?)`;

// Order matters: specific phrases first. Each match is cut out of the text.
const RULES = [
  [`between ${N}\\s*(?:and|-|to)\\s*${N}\\s*${CAL}`, (m) => [['minCalories', +m[1]], ['maxCalories', +m[2]]]],
  [`${LESS}\\s*${N}\\s*${CAL}`, (m) => [['maxCalories', +m[1]]]],
  [`${MORE}\\s*${N}\\s*${CAL}`, (m) => [['minCalories', +m[1]]]],
  [`${N}\\s*${CAL}(?:\\s*(?:or (?:less|under|fewer)|max))?`, (m) => [['maxCalories', +m[1]]]],
  [`(?:${LESS})\\s*${N}\\s*(?:g|grams?)?\\s*(?:of\\s+)?carbs?`, (m) => [['maxCarbs', +m[1]]]],
  [`(?:${MORE}\\s*)?${N}\\s*(?:g|grams?)?\\s*\\+?\\s*(?:of\\s+)?protein(?:\\s*(?:or more|min))?`, (m) => [['minProtein', +m[1]]]],
  [`protein\\s*(?:${MORE})?\\s*${N}\\s*(?:g|grams?)?`, (m) => [['minProtein', +m[1]]]],
  [`(?:${LESS}\\s*)?(?:an?|1|one)\\s*hour`, () => [['maxTime', 60]]],
  [`(?:${LESS}\\s*)?half an hour`, () => [['maxTime', 30]]],
  [`(?:${LESS}\\s*)?${N}[\\s-]*${MIN}(?:\\s*(?:or less|max))?`, (m) => [['maxTime', +m[1]]]],
  ['(?:sort(?:ed)? by |with )?(?:the )?(?:most|highest) protein', () => [['sort', 'protein']]],
  ['(?:sort(?:ed)? by |with )?(?:the )?(?:fewest|lowest|least) calories', () => [['sort', 'calories']]],
  ['(?:quickest|fastest)', () => [['sort', 'time']]],
  ['(?:high|higher|rich)(?: in)?[\\s-]*protein|protein[\\s-]*(?:rich|packed)', () => [['minProtein', HIGH_PROTEIN]]],
  ['low(?:er)?(?: in)?[\\s-]*(?:calories?|cal|kcal)|light', () => [['maxCalories', LOW_CALORIE]]],
  ['low(?:er)?(?: in)?[\\s-]*carbs?', () => [['maxCarbs', LOW_CARB]]],
  ['quick(?: and easy)?|fast|speedy', () => [['maxTime', QUICK]]],
  ['gluten[\\s-]*free|(?:without|no) gluten', () => [['diet', 'gluten-free']]],
  ['lactose[\\s-]*free|(?:without|no) lactose', () => [['diet', 'lactose-free']]],
  ['(?:dairy|milk)[\\s-]*free|(?:without|no) (?:dairy|milk)', () => [['diet', 'dairy-free']]],
  ['vegan|plant[\\s-]*based', () => [['diet', 'vegan']]],
  ['vegetarian|veggie|meat[\\s-]*free|meatless|(?:without|no) meat', () => [['diet', 'vegetarian']]],
  ['pescatarian', () => [['diet', 'pescatarian']]],
  ['(?:without|no|not|excluding|except)\\s+([\\p{L}-]+(?:\\s+(?:cheese|bread|sauce|beans?|berries))?)', (m) => [['exclude', normalise(m[1])]]],
  [`(${MEAL_TYPES.join('|')}|supper)s?`, (m) => [['meal', m[1].toLowerCase() === 'supper' ? 'dinner' : m[1].toLowerCase()]]],
  [`(${CUISINES.filter((c) => c !== 'other').map((c) => c.replace('-', '[\\s-]')).join('|')})`, (m) => [['cuisine', m[1].toLowerCase().replace(/\s/, '-')]]],
];
const STOP = new Set('a an and any are at best can cook cuisine dish do easy find food for from g give good great have healthy i idea in is kcal like looking make me meal my need of on or please protein recipe show simple some something style tasty that the to want what which with calory calorie time'.split(' '));

/**
 * @returns {{constraints: {key, value, text}[], words: string[]}}
 * `text` is the phrase that produced a constraint, so a chip can remove it.
 */
export function parseQuery(query) {
  let rest = ` ${query} `;
  const constraints = [];
  for (const [src, make] of RULES) {
    const re = new RegExp(`(?<![\\p{L}\\p{N}])(?:${src})(?![\\p{L}\\p{N}])`, 'iu');
    let m;
    while ((m = rest.match(re))) {
      for (const [key, value] of make(m)) constraints.push({ key, value, text: m[0].trim() });
      rest = rest.replace(m[0], ' ¦ ');
    }
  }
  const words = rest.split('¦').flatMap((s) => normalise(s).split(' ')).filter((w) => w && !STOP.has(w) && !/^\d+$/.test(w));
  return { constraints, words };
}

const haystack = new WeakMap();
function textOf(r) {
  if (!haystack.has(r)) {
    // `has` lets "fish dinner" and "no egg" work on recipes that only say "salmon" or "omelette".
    haystack.set(r, normalise([r.title, r.creator.name, r.creator.handle, ...r.ingredients.flatMap((i) => [i.name, i.nameFi, ...(byId.get(i.catalogueId)?.aliases ?? []), ...(byId.get(i.catalogueId)?.has ?? [])])].join(' ')));
  }
  return haystack.get(r);
}
const ingredientText = (r) => normalise(r.ingredients.flatMap((i) => [i.name, i.nameFi]).join(' '));
/** Each word must start a word in the recipe, so "tom" finds tomato but "ham" does not find champignon. */
export const matchesText = (r, text) => normalise(text).split(' ').filter(Boolean).every((w) => ` ${textOf(r)}`.includes(` ${w}`));

export const emptyFilters = () => ({ minProtein: null, maxCalories: null, maxTime: null, meals: [], foods: [], cuisines: [], diets: [], ingredients: [] });

export function searchRecipes(recipes, query, filters, sort = 'protein') {
  const { constraints, words } = parseQuery(query);
  const has = (key) => constraints.filter((c) => c.key === key).map((c) => c.value);
  const low = (v, limits) => limits.every((l) => l == null || (v != null && v <= l));
  const high = (v, limits) => limits.every((l) => l == null || (v != null && v >= l));
  const any = (want, got) => !want.length || want.some((w) => got.includes(w));
  const by = has('sort').at(-1) ?? sort;
  const found = recipes.filter((r) => {
    const n = r.nutrition;
    return high(n.protein, [filters.minProtein, ...has('minProtein')])
      && low(n.calories, [filters.maxCalories, ...has('maxCalories')]) && high(n.calories, has('minCalories'))
      && low(n.carbs, has('maxCarbs')) && low(r.timeMinutes, [filters.maxTime, ...has('maxTime')])
      && any(filters.meals, r.mealTypes) && any(has('meal'), r.mealTypes)
      && any(filters.foods, foodsIn(r))
      && any(filters.cuisines, [r.cuisine]) && any(has('cuisine'), [r.cuisine])
      && [...filters.diets, ...has('diet')].every((d) => r.diets.includes(d))
      && filters.ingredients.every((i) => ` ${ingredientText(r)}`.includes(` ${normalise(i)}`))
      && has('exclude').every((x) => !` ${textOf(r)}`.includes(` ${x}`))
      && words.every((w) => ` ${textOf(r)}`.includes(` ${w}`));
  });
  const num = (v, bad) => v ?? bad;
  const cmp = {
    protein: (a, b) => num(b.nutrition.protein, -1) - num(a.nutrition.protein, -1),
    calories: (a, b) => num(a.nutrition.calories, 1e9) - num(b.nutrition.calories, 1e9),
    time: (a, b) => num(a.timeMinutes, 1e9) - num(b.timeMinutes, 1e9),
  }[by];
  return { results: found.sort((a, b) => cmp(a, b) || a.title.localeCompare(b.title)), constraints, words, sort: by };
}
