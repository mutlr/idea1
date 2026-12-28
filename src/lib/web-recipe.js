/** Turns recipe data published by websites into our recipe format. */
import { parse } from 'node-html-parser';
import { parseIngredientLine, parseRecipeText, findMeals, findCuisine } from './parse.js';
import { estimateNutrition, makeRecipe, suggestDiets } from './recipe.js';

const list = (v) => (Array.isArray(v) ? v : v == null || v === '' ? [] : [v]);
const number = (v) => { const m = String(list(v)[0] ?? '').replace(',', '.').match(/\d+(\.\d+)?/); return m ? Number(m[0]) : null; };
const whole = (v) => (number(v) == null ? null : Math.round(number(v)));

/** Plain text of an HTML snippet. Never inserted into the page. */
export function plain(htmlText) {
  return parse(`<div>${htmlText ?? ''}</div>`).textContent.replace(/\s+/g, ' ').trim();
}
/** ISO 8601 durations: PT1H30M -> 90 */
export function minutes(iso) {
  const m = String(iso ?? '').match(/^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?/i);
  const n = m ? (+m[1] || 0) * 1440 + (+m[2] || 0) * 60 + (+m[3] || 0) : 0;
  return n || null;
}

function build({ title, creator, servings, time, lines, steps, nutrition = {}, tags = '' }) {
  const ingredients = lines.filter((l) => !/^\D*:$/.test(l.trim())).map(parseIngredientLine).filter((i) => i.name);
  const n = Math.min(50, Math.max(1, servings || 2));
  const est = estimateNutrition(ingredients, n);
  const stated = nutrition.calories > 0;
  return makeRecipe({
    title: title.slice(0, 120), creator: { name: creator ?? '', handle: '' }, servings: n, timeMinutes: time || null, ingredients,
    steps: steps.map((s) => s.trim()).filter(Boolean), cuisine: findCuisine(tags), mealTypes: findMeals(tags), diets: suggestDiets(ingredients) ?? [],
    nutrition: stated ? { ...nutrition, protein: nutrition.protein ?? est.protein, carbs: nutrition.carbs ?? est.carbs, fat: nutrition.fat ?? est.fat, estimated: false } : est.counted ? est : {},
  });
}

/** WP Recipe Maker, the most common WordPress recipe plugin. */
export function fromWprm(r, author) {
  return build({
    title: plain(r.name), creator: plain(r.author_name) || author, servings: whole(r.servings), time: whole(r.total_time) || (whole(r.prep_time) ?? 0) + (whole(r.cook_time) ?? 0),
    lines: list(r.ingredients).flatMap((g) => list(g.ingredients)).map((i) => {
      const note = plain(i.notes).split(',').filter((x) => !/[$€£]\s?\d/.test(x)).join(',').trim();
      return `${plain(`${i.amount ?? ''} ${i.unit ?? ''} ${i.name ?? ''}`)}${note ? `, ${note}` : ''}`;
    }),
    steps: list(r.instructions).flatMap((g) => list(g.instructions)).map((s) => plain(s.text)),
    nutrition: { calories: whole(r.nutrition?.calories), protein: whole(r.nutrition?.protein), carbs: whole(r.nutrition?.carbohydrates), fat: whole(r.nutrition?.fat) },
    tags: [...list(r.tags?.course), ...list(r.tags?.cuisine)].map((t) => t.name).join(' '),
  });
}

/** Find schema.org Recipe data inside any JSON-LD value. */
export function findSchema(node) {
  if (Array.isArray(node)) { for (const x of node) { const hit = findSchema(x); if (hit) return hit; } return null; }
  if (!node || typeof node !== 'object') return null;
  if (list(node['@type']).includes('Recipe')) return node;
  return findSchema(node['@graph']) ?? findSchema(node.mainEntity) ?? null;
}
export function fromSchema(r) {
  const steps = (v) => (typeof v === 'string' ? plain(v.replace(/<\/(p|li)>|<br\s*\/?>/gi, '\u2028')).split(/\u2028|\n/) : list(v).flatMap((s) => (typeof s === 'string' ? [plain(s)] : s.itemListElement ? steps(s.itemListElement) : [plain(s.text ?? s.name)])));
  const n = r.nutrition ?? {};
  return build({
    title: plain(r.name), creator: plain(list(r.author)[0]?.name ?? (typeof list(r.author)[0] === 'string' ? list(r.author)[0] : '')),
    servings: whole(r.recipeYield), time: minutes(r.totalTime) ?? ((minutes(r.prepTime) ?? 0) + (minutes(r.cookTime) ?? 0)),
    lines: list(r.recipeIngredient ?? r.ingredients).map(plain), steps: steps(r.recipeInstructions),
    nutrition: { calories: /kJ/i.test(n.calories) && !/k?cal/i.test(n.calories) ? null : whole(n.calories), protein: whole(n.proteinContent), carbs: whole(n.carbohydrateContent), fat: whole(n.fatContent) },
    tags: [r.recipeCategory, r.recipeCuisine, r.keywords].flatMap(list).join(' '),
  });
}
function schemaFromDocument(doc) {
  for (const s of doc.querySelectorAll('script[type="application/ld+json"]')) {
    try { const hit = findSchema(JSON.parse(s.rawText)); if (hit) return hit; } catch { /* some sites publish broken data */ }
  }
  return null;
}

/** Older sites mark the recipe inside the page's own text instead. */
function schemaFromMarkup(doc) {
  const root = doc.querySelector('[itemtype$="schema.org/Recipe"]') ?? doc;
  const all = (prop) => root.querySelectorAll(`[itemprop~="${prop}"]`);
  const one = (prop) => { const e = all(prop)[0]; return e && (e.getAttribute('content') ?? e.getAttribute('datetime') ?? e.innerHTML); };
  const inside = (e) => { const items = e.querySelectorAll('li, p'); return (items.length ? items : [e]).map((i) => i.innerHTML); };
  const recipeIngredient = [...all('recipeIngredient'), ...all('ingredients')].map((e) => e.innerHTML);
  if (recipeIngredient.length < 2) return null;
  return {
    name: one('name') ?? doc.querySelector('h1')?.innerHTML, author: plain(one('author')), recipeIngredient, recipeInstructions: all('recipeInstructions').flatMap(inside),
    ...Object.fromEntries(['recipeYield', 'totalTime', 'prepTime', 'cookTime', 'recipeCategory', 'recipeCuisine'].map((k) => [k, plain(one(k))])),
    nutrition: Object.fromEntries(['calories', 'proteinContent', 'carbohydrateContent', 'fatContent'].map((k) => [k, plain(one(k))])),
  };
}

/** Keeps line breaks where the page has them, and drops what is not text. */
const readable = (html) => parse(html.replace(/<(script|style|figure|noscript|svg)\b[\s\S]*?<\/\1>/gi, '').replace(/<br\s*\/?>/gi, '\n').replace(/<li\b[^>]*>/gi, '$&- ').replace(/<\/(?:p|li|h[1-6]|div|tr)>/gi, '\n$&')).textContent;

/** An article body: a recipe card we recognise, or "Ingredients" and "Method" headings. */
export function fromArticle(html, { title, author, tags = '' }) {
  const doc = parse(html);
  const schema = schemaFromDocument(doc) ?? schemaFromMarkup(doc);
  if (schema) return fromSchema(schema);
  const text = (sel, root = doc) => root.querySelector(sel)?.textContent.trim() ?? '';
  const texts = (sel) => [...doc.querySelectorAll(sel)].map((e) => e.textContent.replace(/[▢☐]/g, '').replace(/\s+/g, ' ').trim()).filter(Boolean);
  const cards = [
    { ing: '.wprm-recipe-ingredient', step: '.wprm-recipe-instruction-text', name: '.wprm-recipe-name', by: '.wprm-recipe-author', n: '.wprm-recipe-servings', time: '.wprm-recipe-total_time-container' },
    { ing: '.tasty-recipes-ingredients li', step: '.tasty-recipe-instructions li, .tasty-recipes-instructions li', name: '.tasty-recipes-title', by: '.tasty-recipes-author-name', n: '.tasty-recipes-yield', time: '.tasty-recipes-total-time' },
    { ing: '.mv-create-ingredients li', step: '.mv-create-instructions li', name: '.mv-create-title', by: '.mv-create-author', n: '.mv-create-yield', time: '.mv-create-time-total' },
  ];
  for (const c of cards) {
    const lines = texts(c.ing);
    if (lines.length < 2) continue;
    const span = text(c.time), h = span.match(/(\d+)\s*(?:h|hour)/i), m = span.match(/(\d+)\s*m/i);
    return build({ title: text(c.name) || title, creator: text(c.by) || author, servings: whole(text(c.n)), time: (h ? h[1] * 60 : 0) + (m ? +m[1] : 0), lines, steps: texts(c.step), tags });
  }
  // Plain article: read it like a pasted recipe.
  const r = parseRecipeText(`${title}\n${readable(html)}`);
  if (r.ingredients.length < 2) return null;
  r.title = title;
  r.creator = { name: author || r.creator.name, handle: '' };
  if (tags) r.cuisine = findCuisine(tags);
  return r;
}

/** A whole page, as the site sends it to any browser. */
export function fromPage(html) {
  const doc = parse(html);
  const schema = schemaFromDocument(doc) ?? schemaFromMarkup(doc);
  if (schema) return fromSchema(schema);
  const body = doc.querySelector('article') ?? doc.querySelector('main');
  const meta = (name) => plain(doc.querySelector(`meta[property="${name}"]`)?.getAttribute('content'));
  return body && fromArticle(body.innerHTML, { title: meta('og:title') || plain(doc.querySelector('h1')?.innerHTML), author: meta('og:site_name') });
}
