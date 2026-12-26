/**
 * IMPORTER: the one module to replace when real imports arrive.
 *
 * Contract used by the app:
 *   checkLink(text)            -> { ok, url, platform } or { ok: false, reason }
 *   importFromLink(url)        -> Promise<Recipe draft>, throws if it fails
 *   importFromCaption(text, url) -> Recipe draft
 *   IS_DEMO                    -> true shows the "Demo" labels
 *
 * TODAY importFromLink IS SIMULATED. It never opens the link: it returns one of the
 * samples below. A real version should call your own server, which can read the
 * video or page, and return a draft built with makeRecipe(). Then set IS_DEMO to false.
 * importFromCaption is real: it reads the pasted text on the device.
 */
import { parseRecipeText } from './lib/parse.js';
import { safeUrl } from './lib/recipe.js';

export const IS_DEMO = true;

const on = (host, ...domains) => domains.some((d) => host === d || host.endsWith(`.${d}`));

export function checkLink(text) {
  const found = String(text).match(/https?:\/\/[^\s<>"]+/i)?.[0] ?? (/^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(String(text).trim()) ? `https://${String(text).trim()}` : '');
  const url = safeUrl(found);
  if (!url) return { ok: false, reason: String(text).trim() ? 'notLink' : 'empty' };
  const { hostname, pathname } = new URL(url);
  const host = hostname.toLowerCase();
  if (!host.includes('.')) return { ok: false, reason: 'notLink' };
  if (on(host, 'tiktok.com')) {
    const video = /\/(video|photo|t)\/\w+/.test(pathname) || (/^(vm|vt)\./.test(host) && pathname.length > 1);
    return video ? { ok: true, url, platform: 'tiktok' } : { ok: false, reason: 'notVideo' };
  }
  if (on(host, 'instagram.com')) return /\/(reels?|p|share)\/[\w-]+/.test(pathname) ? { ok: true, url, platform: 'instagram' } : { ok: false, reason: 'notVideo' };
  if (on(host, 'youtube.com', 'youtu.be')) {
    const video = host.endsWith('youtu.be') ? pathname.length > 1 : /\/shorts\/[\w-]+/.test(pathname) || new URL(url).searchParams.has('v');
    return video ? { ok: true, url, platform: 'youtube' } : { ok: false, reason: 'notVideo' };
  }
  return { ok: true, url, platform: 'website' };
}

/** Original sample captions by fictional creators, one per platform. */
const DEMO = {
  tiktok: { cuisine: 'korean', mealTypes: ['dinner'], colour: 'lingon', text: `Sticky gochujang chicken traybake
by Demo Kitchen
Serves 4
Total time 40 min
Ingredients:
700 g chicken thigh
3 tbsp gochujang
2 tbsp soy sauce
1 tbsp honey
3 garlic cloves
1 broccoli
2 carrots
300 g basmati rice
2 spring onions
Method:
1. Heat the oven to 220 °C and line a tray with baking paper.
2. Stir the gochujang, soy sauce, honey and grated garlic together, then coat the chicken in it.
3. Spread the chicken and sliced carrots on the tray and roast for 15 minutes.
4. Add the broccoli florets, turn everything over and roast for 12 minutes more.
5. Cook the rice meanwhile. Serve with sliced spring onion on top.` },
  instagram: { cuisine: 'mediterranean', mealTypes: ['lunch', 'dinner'], colour: 'cloudberry', text: `Crispy halloumi and chickpea tray
by Demo Greens
Serves 3
Total time 30 min
Ingredients:
200 g halloumi
2 cans (230 g) chickpeas
2 bell peppers
250 g cherry tomatoes
1 red onion
1 tbsp olive oil
2 tsp smoked paprika
200 g Greek yogurt
1 lemon
Method:
1. Heat the oven to 225 °C.
2. Dry the chickpeas well, then toss them with the oil, paprika, sliced peppers, onion and tomatoes.
3. Roast for 15 minutes.
4. Lay cubes of halloumi on top and roast for 10 minutes until golden.
5. Mix lemon juice into the yogurt and spoon it over before serving.` },
  youtube: { cuisine: 'american', mealTypes: ['dinner'], colour: 'spruce', text: `Burger bowl with pickle-style cucumber
by Demo Grill
Serves 2
Total time 20 min
Ingredients:
350 g lean beef mince
400 g potatoes
1/2 cucumber
150 g cherry tomatoes
1 romaine lettuce
100 g cottage cheese
1 tbsp mustard
1/2 red onion
Method:
1. Dice the potatoes small and cook them in the microwave for 6 minutes, then brown them in a hot pan.
2. Fry the mince over high heat, pressing it flat so the edges crisp. Season it well.
3. Slice the cucumber thinly, salt it and leave it for 5 minutes.
4. Blend the cottage cheese and mustard into a smooth sauce.
5. Build the bowls on shredded lettuce and pour the sauce over.` },
  website: { cuisine: 'finnish', mealTypes: ['lunch', 'dinner'], colour: 'sky', text: `Creamy salmon soup with extra fish
by Demo Cookbook
Serves 4
Total time 35 min
Ingredients:
600 g salmon fillet
700 g potatoes
2 carrots
1 onion
8 dl water
1 vegetable stock cube
2 dl cooking cream
1 pack fresh dill
Method:
1. Dice the potatoes, carrots and onion.
2. Simmer them in the water with the stock cube for 15 minutes.
3. Stir in the cream and add the salmon in large cubes.
4. Leave the pan on low heat for 6 minutes without stirring, so the fish stays whole.
5. Finish with plenty of chopped dill.` },
};

export async function importFromLink(url, { delay = 1200 } = {}) {
  const link = checkLink(url);
  if (!link.ok) throw new Error(link.reason);
  await new Promise((r) => setTimeout(r, delay));
  const { text, ...known } = DEMO[link.platform];
  const r = parseRecipeText(text);
  return { ...r, ...known, source: { type: 'import', platform: link.platform, url: link.url, demo: true } };
}

export function importFromCaption(text, linkText = '') {
  const link = checkLink(linkText || text);
  const r = parseRecipeText(text);
  return { ...r, source: { type: 'caption', platform: link.ok ? link.platform : '', url: link.ok ? link.url : '', demo: false } };
}
