/** The kinds of food people browse by on Discover. `art` is a picture from lib/art.js. */
import { byId } from './ingredients.js';
import { toGrams } from '../lib/units.js';

const f = (id, art, colour, ids) => ({ id, art, colour, ids: new Set(ids.split(' ')) });
export const FOODS = [
  f('chicken', 'chicken', 'cloudberry', 'chicken-breast chicken-thigh'),
  f('fish', 'salmon', 'sky', 'salmon cold-smoked-salmon tuna-canned cod prawns trout herring mackerel mussels'),
  f('beef', 'beef', 'spruce', 'beef-mince beef-strips mixed-mince stewing-beef'),
  f('turkey', 'meatball', 'lingon', 'turkey-mince turkey-breast'),
  f('pork', 'beef', 'sky', 'pork-mince pork-fillet mixed-mince bacon ham sausage'),
  f('egg', 'egg', 'cloudberry', 'egg eggwhite'),
  f('dairy', 'cube', 'lilac', 'quark skyr greek-yogurt yogurt-plain cottage-cheese feta halloumi mozzarella ricotta cream-cheese grated-cheese goat-cheese blue-cheese brie kefir'),
  f('tofu', 'tofu', 'spruce', 'tofu soy-mince tempeh soy-yogurt edamame'),
  f('beans', 'blackbean', 'cloudberry', 'black-beans white-beans kidney-beans chickpeas red-lentils green-lentils'),
  f('rice', 'rice', 'lingon', 'basmati-rice jasmine-rice rice-cooked quinoa bulgur couscous barley buckwheat'),
  f('pasta', 'pasta', 'sky', 'wholegrain-pasta pasta-white egg-noodles rice-noodles gnocchi'),
  f('potato', 'potato', 'spruce', 'potato sweet-potato'),
  f('bread', 'bread', 'lilac', 'rye-bread bread-white tortilla corn-tortilla burger-bun naan'),
  f('berries', 'raspberry', 'cloudberry', 'bilberries raspberries lingonberries strawberries berries'),
];

const MIN_GRAMS = 30;
const cache = new WeakMap();
/** Foods that matter in a recipe. One egg binding a tray of meatballs does not make it an egg dish. */
export function foodsIn(recipe) {
  if (!cache.has(recipe)) {
    const enough = (i) => { const g = toGrams(i.amount, i.unit, byId.get(i.catalogueId)); return g == null || g / recipe.servings >= MIN_GRAMS; };
    cache.set(recipe, FOODS.filter((food) => recipe.ingredients.some((i) => food.ids.has(i.catalogueId) && enough(i))).map((food) => food.id));
  }
  return cache.get(recipe);
}
