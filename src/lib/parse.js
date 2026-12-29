/** Turn pasted recipe text into structured data. Runs on the device, no AI. */
import { parseUnit, UNITS } from './units.js';
import { ingredient, estimateNutrition, suggestDiets, makeRecipe, CUISINES, MEAL_TYPES } from './recipe.js';
import { matchIngredient } from '../data/ingredients.js';

const VULGAR = { '¼': 0.25, '½': 0.5, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3, '⅛': 0.125 };
const NUM = String.raw`(?:\d+\s+\d+\/\d+|\d+\/\d+|\d+(?:[.,]\d+)?\s*[¼½¾⅓⅔⅛]?|[¼½¾⅓⅔⅛])`;
export function parseNumber(s) {
  if (s == null) return null;
  let t = String(s).trim().replace(',', '.');
  if (!t) return null;
  let extra = 0;
  t = t.replace(/[¼½¾⅓⅔⅛]/, (g) => { extra = VULGAR[g]; return ''; }).trim();
  const m = t.match(/^(?:(\d+)\s+)?(\d+)\/(\d+)$/);
  const n = m ? (+m[1] || 0) + (+m[3] ? m[2] / m[3] : 0) : t === '' ? 0 : Number(t);
  const v = n + extra;
  return Number.isFinite(v) && v > 0 ? v : null;
}

const BULLET = /^\s*(?:[-–—•*·▪◦‣✅✔👉➡▢□☐]\uFE0F?\s*)+/u;

/** "1 (400 g) can chickpeas, drained" -> { amount, unit, name, note, ... } */
export function parseIngredientLine(line) {
  let s = line.replace(BULLET, '').replace(/\*+(?=\s|$|,)/g, '').replace(/\s+/g, ' ').trim(); // stars point to footnotes
  let amount = null, unit = 'pcs', note = '';
  s = s.replace(/^((?:juice|zest)(?: (?:and|&) (?:juice|zest))?) of\s+/i, (_, w) => { note = w.toLowerCase(); return ''; });
  s = s.replace(/^(pinch|ripaus)\s/i, '1 $1 ');
  s = s.replace(/^(\d+)\s*[x×]\s*\d+(?:[.,]\d+)?\s*(?:g|ml|oz)\.?\s+(cans?|tins?|packs?|packets?)\b/i, '$1 $2'); // "2 x 400 g tins" is 2 tins
  s = s.replace(/^(\d+)\s*[x×]\s*(\d+(?:[.,]\d+)?)\s*(kg|g|ml|dl|l|oz|lbs?)\b/i, (_, n, each, u) => `${Math.round(n * parseNumber(each) * 100) / 100} ${u}`); // "2 x 400 g tomatoes" is 800 g
  s = s.replace(/^(\p{L}.*\p{L})\s*[x×]\s*(\d+)$/iu, '$1 $2'); // "eggs x 6"
  s = s.replace(/^(\d+) (?:and|&) (?=\d+\/\d|[¼½¾⅓⅔⅛])/i, '$1 ').replace(/^(?:an?|one) and an? half /i, '1 1/2 '); // "2 and 1/2 cups"
  const m = s.match(new RegExp(`^(?:about |approx\\.? |ca\\.? )?(${NUM})(?:\\s*(?:-|–|to)\\s*(${NUM}))?\\s*(?:x\\s+)?`, 'i'));
  if (m) {
    amount = parseNumber(m[2]) ?? parseNumber(m[1]); // a range buys the larger amount
    s = s.slice(m[0].length);
  } else if (/^(a|an|one|half)\s/i.test(s)) {
    amount = /^half/i.test(s) ? 0.5 : 1;
    s = s.replace(/^(a|an|one|half)\s+(a\s+|an\s+)?/i, '');
  }
  // The amount can come last, as on a shopping list or in a caption: "milk 1 l", "Chicken - 200 g".
  const last = amount == null && s.match(new RegExp(`^(\\D*\\p{L}\\)?)\\s*[-–:,]?\\s+(${NUM})\\s*(\\p{L}+)?\\.?$`, 'u'));
  if (last && parseNumber(last[2]) && (!last[3] || parseUnit(last[3]))) { amount = parseNumber(last[2]); s = `${last[3] ?? ''} ${last[1]}`.trim(); }
  const takeUnit = () => {
    s = s.replace(/^fl(?:uid|\.)?[ -]?(?:oz\.?|ounces?)\s/i, 'floz ');
    const w = s.match(/^([\p{L}]+)\.?(?=\s|$)/u);
    const u = w && parseUnit(w[1]);
    if (!u) return false;
    unit = u; s = s.slice(w[0].length).trim().replace(/^of\s+/i, '');
    return true;
  };
  // Measures with a usual weight: a scoop of protein powder and an American stick of butter.
  const measure = amount != null && s.match(/^(scoops?|sticks?)\s+(?:of\s+)?(?=.*(?:protein|whey|butter))/i);
  if (measure) { amount *= /^sc/i.test(measure[1]) ? 30 : 113; s = `g ${s.slice(measure[0].length)}`; }
  const handful = amount != null && s.match(/^(?:small |large |big |good )?handfuls?\s+(?:of\s+)?/i);
  if (handful) { note = `${amount === 1 ? 'a' : amount} ${handful[0].replace(/\s+(?:of\s+)?$/i, '').toLowerCase()}`; amount = null; s = s.slice(handful[0].length); }
  if (amount != null) s = s.replace(/^(?:heads?|stalks?|ribs?)\s+(?:of\s+)?/i, '');
  if (amount != null && takeUnit() && UNITS[unit].family === 'mass') s = s.replace(/^(?:cans?|tins?|packs?|packages?|jars?|pkg)\.?\s+(?:of\s+)?/i, '');
  // A weight in brackets is more exact than "1 can".
  const weight = s.match(new RegExp(`\\(\\s*(${NUM})[\\s-]*(g|kg|ml|dl|l|oz|lb|ounces?|pounds?|grams?)\\b[^)]*\\)`, 'i'));
  if (weight && amount != null) {
    s = s.replace(weight[0], ' ').trim();
    if (unit === 'pcs') takeUnit();
    if (!['mass', 'volume'].includes(unit) && ['pcs', 'can', 'pack'].includes(unit)) { amount *= parseNumber(weight[1]); unit = parseUnit(weight[2]); }
  }
  s = s.replace(/\(([^)]*)\)/g, (_, n) => { note = note || n.trim(); return ' '; });
  s = s.replace(/[,;]?\s*(to taste|as needed|optional)\.?$/i, (_, n) => { note = note || n; return ''; });
  const comma = s.indexOf(',');
  if (comma > 0) { note = [s.slice(comma + 1).trim(), note].filter(Boolean).join(', '); s = s.slice(0, comma); }
  let name = s.replace(/\s+/g, ' ').replace(/[.:;]+$/, '').trim();
  // "2 garlic cloves" -> 2 cloves of garlic
  const tail = name.match(/^(.+?)\s+(cloves?|slices?)$/i);
  if (tail && unit === 'pcs' && amount != null) { name = tail[1]; unit = parseUnit(tail[2]); }
  if (unit === 'pcs' && amount != null && /^(garlic|valkosipulin ?kyn(si|ttä))$/i.test(name)) unit = 'clove';
  // "Paprika" by the spoon is the spice; otherwise it can be the vegetable, as in Finnish.
  if (/^(?:tsp|tbsp|pinch)$/.test(unit) && /(^|\s)paprika$/i.test(name)) name += ' powder';
  return ingredient({ name, amount, unit, note });
}

const MEAL_WORDS = { breakfast: 'breakfast|brunch|aamiai\\w+|aamupala', lunch: 'lunch|lounas', dinner: 'dinner|supper|main course|main dish|entree|päivällinen|pääruoka|päiväruoka', snack: 'snack|appetizer|välipala', dessert: 'dessert|jälkiruoka|baking' };
export const findMeals = (text) => MEAL_TYPES.filter((t) => new RegExp(`(?<!\\p{L})(?:${MEAL_WORDS[t]})s?(?!\\p{L})`, 'iu').test(text));
export const findCuisine = (text) => CUISINES.find((c) => c !== 'other' && text.toLowerCase().includes(c.replace('-', ' '))) ?? 'other';

const HEAD_ING = /^(?:the\s+)?(?:ingredients?|ainekset|you(?:'|’)?ll need|you will need|what you need|tarvitset|raaka-aineet)(?![\p{L}])[^:\n]{0,30}?(?::|$)/iu;
const HEAD_STEP = /^(?:method|steps?|instructions?|directions?|preparation|how to(?: make(?: it)?)?|(?:valmistus)?ohje(?:et)?|valmistus|näin teet|tee näin)\s*(?::|$)/iu;
const HEAD_OTHER = /^(?:nutrition|macros?|per serving|notes?|tips?)\b/i;
const MEASURED = new RegExp(`^${NUM}\\s*(?:k?g|[dcm]?l|rkl|tl|tbsp|tsp|cups?|oz|lbs?)(?![\\p{L}])`, 'iu');
const CHATTER = /^(?:please\s+)?(?:follow|like and|save this|share this|tag (?:a|your)|link in bio|comment)\b/i;
const STEP_VERB = /^(?:add|bake|beat|blend|boil|bring|brown|chop|combine|cook|cover|cut|drain|dice|divide|fold|fry|garnish|grate|grill|heat|leave|let|marinate|mash|melt|mix|place|pour|preheat|put|reduce|rinse|roast|season|serve|shape|simmer|slice|spread|sprinkle|stir|taste|then|thread|toast|top|toss|transfer|turn|warm|whisk)\b/i;

export function parseRecipeText(text) {
  const raw = text.replace(/\r/g, '').replace(/\u00a0/g, ' ')
    // Some captions are one long line: "Tomato pasta ingredients: 200 g pasta, ... method: boil the pasta."
    .replace(/([^\n]) +((?:ingredients|ainekset|method|instructions|directions|ohje|valmistus)\s*:)/gi, (all, before, head) => (/[\p{L}]/u.test(before) && /^(?:the|of|to)$/i.test(before) ? all : `${before}\n${head}`));
  const grab = (re) => { const m = raw.match(re); return m ? parseNumber(m[1]) : null; };
  // "42P | 38C | 12F": only when at least two stand together.
  const shorthand = raw.match(/(?:\b\d+\s*g?\s*[PCF]\b[\s|/,•·-]*){2,3}/)?.[0] ?? '';
  const short = (l) => { const m = shorthand.match(new RegExp(`(\\d+)\\s*g?\\s*${l}\\b`)); return m ? +m[1] : null; };
  // Only count macros given for the whole serving, not "500 g chicken".
  const macros = {
    calories: grab(/(\d{2,4})\s*(?:kcal|calories|cals?)\b/i) ?? grab(/(?:kcal|calories)\s*:?\s*(\d{2,4})/i),
    protein: grab(/(\d+(?:[.,]\d+)?)\s*g\s*(?:of\s+)?protein(?!\s+(?:powder|bar))\b/i) ?? grab(/protein\s*:\s*(\d+)/i) ?? short('P'),
    carbs: grab(/(\d+(?:[.,]\d+)?)\s*g\s*(?:of\s+)?carb(?:s|ohydrates?)?\b/i) ?? grab(/carb(?:s|ohydrates?)?\s*:\s*(\d+)/i) ?? short('C'),
    fat: grab(/(\d+(?:[.,]\d+)?)\s*g\s*(?:of\s+)?fat\b/i) ?? grab(/\bfat\s*:\s*(\d+)/i) ?? short('F'),
  };
  const servings = grab(/(?:serves|servings?\s*:|makes|portions?\s*:)\s*(\d+)/i) ?? grab(/(\d+)\s*(?:servings|portions|annosta)(?!\p{L})/iu);
  const hours = grab(/(\d+(?:[.,]\d+)?)\s*(?:h|hrs?|hours?)\b/i);
  const labelled = raw.match(/(?:total(?: time)?|time|ready in|takes)\s*:?\s*(?:(\d+)\s*(?:h|hrs?|hours?)\s*)?(?:(\d+)\s*min)?/i);
  let time = labelled && (labelled[1] || labelled[2]) ? (+labelled[1] || 0) * 60 + (+labelled[2] || 0) : null;

  const part = (w) => +(raw.match(new RegExp(`^\\W*${w}(?:[a-z]* time)?\\s*:?\\s*(\\d+)\\s*min`, 'im'))?.[1] ?? 0);
  if (time == null && part('prep') && part('cook(?:ing)?')) time = part('prep') + part('cook(?:ing)?');

  // A screenshot of a caption starts with the creator's user name: "cook.tester".
  const user = raw.trim().match(/^(?=[a-z0-9._]*[._])[a-z0-9][a-z0-9._]{2,29}(?=\n)/)?.[0] ?? '';
  const handle = raw.match(/(?:^|[\s(])@([\w.]{2,30})/)?.[1]?.replace(/\.$/, '') || user;
  const by = raw.match(/^(?:recipe\s+)?by:?\s+([^\n@]{2,40})$/im)?.[1]?.trim() ?? '';

  const lines = raw.trim().slice(user.length).split('\n').map((l) => l.trim()).filter((l) => l && !/^(#[\p{L}\p{N}_]+\s*)+$/u.test(l));
  let title = '', mode = null;
  const ings = [], steps = [], loose = [];
  const meta = (l) => /^(?:serves|servings?|makes|portions?|time|total|ready in|takes|prep|cook time|recipe by|by)\b\s*:?\s*[\d@a-z]/i.test(l) && l.length < 60 && !STEP_VERB.test(l) || /^@[\w.]+$/.test(l) || /^https?:/.test(l);
  const splitList = (s) => s.split(/\s*[;•]\s*|,\s+(?=\d|[¼½¾⅓⅔⅛]|(?:a|an|some|handful|pinch)\s)/).filter(Boolean);
  const cleanStep = (l) => l.replace(BULLET, '').replace(/^(?:step\s*)?\d+\uFE0F?\u20E3?\s*[.):\-]?\s*/i, '').replace(/\s*(#[\p{L}\p{N}_]+\s*)+$/u, '').trim();
  const splitSteps = (l) => {
    const s = l.replace(/\s*(#[\p{L}\p{N}_]+\s*)+$/u, '');
    // Some people never use capitals. Then a full stop is all there is to go by.
    const parts = /(?:^|\s)\d+[.)]\s/.test(s) ? s.split(/(?:^|\s)\d+[.)]\s+/) : s.split(/(?<=[.!])\s+\p{Lu}/u.test(s) ? /(?<=[.!])\s+(?=\p{Lu})/u : /(?<=[.!])\s+/);
    return parts.map((x) => x.trim()).filter(Boolean);
  };

  for (const line of lines) {
    const bare = line.replace(BULLET, '').replace(/^[^\p{L}\p{N}@#]+/u, '').replace(/\*\*/g, '');
    let m;
    if ((m = bare.match(HEAD_ING))) { mode = 'ing'; const rest = bare.slice(m[0].length).trim(); if (rest) {
      const inline = rest.split(/\b(?:method|steps|instructions|directions)\s*:/i);
      ings.push(...splitList(inline[0])); if (inline[1]) steps.push(...splitSteps(inline[1])); } continue; }
    if ((m = bare.match(HEAD_STEP))) { mode = 'step'; const rest = bare.slice(m[0].length).trim(); if (rest) steps.push(...splitSteps(rest)); continue; }
    if (HEAD_OTHER.test(bare)) { mode = mode ? 'other' : null; continue; }
    if (meta(bare) || /^\d+\s*(?:servings?|portions?|annosta)$/i.test(bare)) continue;
    if (/^\d+\s*(?:kcal|calories|cal)\b/i.test(bare) || /^\d+\s*g\s*(?:protein|carbs?|fat)\b(?!\s+powder)/i.test(bare)) continue;
    // "200 g tofu" on the first line is an ingredient, and "1. Fry" a step: the text was pasted without its title.
    if (!title && mode == null && !MEASURED.test(bare) && !/^\d+[.)]\s/.test(bare)) { title = bare.replace(/\s*(#[\p{L}\p{N}_]+\s*)+$/u, '').replace(/\s*@[\w.]+/g, '').trim(); continue; }
    if (mode === 'ing') { if (!/:$/.test(bare)) ings.push(bare); continue; }
    if (mode === 'step') { const s = cleanStep(line); if (s && !/^#/.test(s) && !(s.length < 40 && /:$/.test(s)) && !CHATTER.test(s)) steps.push(s); continue; }
    if (mode == null) loose.push(line);
  }
  // No headings: judge each line by its shape.
  if (!ings.length) for (const line of loose) {
    const numbered = /^\s*(?:step\s*)?\d+\s*[.)]\s/i.test(line);
    const bare = line.replace(BULLET, '');
    if (numbered || STEP_VERB.test(bare)) steps.push(cleanStep(line));
    else if (new RegExp(`^${NUM}`).test(bare) || (bare.length < 40 && matchIngredient(bare))) ings.push(bare);
    else if (steps.length && bare.length > 25) steps.push(bare);
  }
  if (time == null) { // add up nothing: take the longest single time mentioned
    const all = [...raw.matchAll(/(\d+)\s*(?:minutes?|mins?)\b/gi)].map((x) => +x[1]);
    time = hours ? Math.round(hours * 60) : all.length ? Math.max(...all) : null;
  }
  const ingredients = ings.map(parseIngredientLine).filter((i) => i.name);
  const n = servings && servings <= 50 ? Math.round(servings) : 2;
  const est = estimateNutrition(ingredients, n);
  const stated = macros.calories != null || macros.protein != null;
  return makeRecipe({
    title: title.slice(0, 120), creator: { name: by || (handle ? `@${handle}` : ''), handle: handle ? `@${handle}` : '' },
    source: { type: 'caption' }, servings: n, timeMinutes: time, ingredients, steps,
    cuisine: findCuisine(raw), mealTypes: findMeals(raw),
    diets: suggestDiets(ingredients) ?? [],
    nutrition: stated
      ? { calories: macros.calories ?? est.calories, protein: macros.protein ?? est.protein, carbs: macros.carbs ?? est.carbs, fat: macros.fat ?? est.fat, estimated: ['calories', 'protein', 'carbs', 'fat'].some((k) => macros[k] == null) }
      : est.counted ? est : {},
  });
}
