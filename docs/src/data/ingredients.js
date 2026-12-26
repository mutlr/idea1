/**
 * Ingredient catalogue. The stable `id` is what recipes, the shopping list and,
 * later, store products and prices all join on. Never reuse or rename an id.
 *
 * per100: [kcal, protein, carbs, fat] per 100 g, typical values, estimates only.
 * units:  grams for one of a countable unit (pcs, clove, slice, can, pack).
 * density: grams per ml, used for spoons, dl and cups.
 * has:    what the ingredient contains, used to suggest diets.
 */
const c = (id, name, nameFi, category, per100, extra = {}) =>
  ({ id, name, nameFi, category, per100, units: {}, density: 1, has: [], aliases: [], art: null, ...extra });

export const CATEGORIES = ['produce', 'meat', 'fish', 'dairy', 'bakery', 'dry', 'canned', 'frozen', 'spices', 'other'];

export const CATALOGUE = [
  // Meat and fish
  c('chicken-breast', 'chicken breast', 'kananrintafilee', 'meat', [106, 23, 0, 1.5], { units: { pcs: 160 }, has: ['meat'], aliases: ['chicken fillet', 'chicken'], art: 'chicken' }),
  c('chicken-thigh', 'chicken thigh', 'kanan paistileike', 'meat', [145, 19, 0, 8], { units: { pcs: 100 }, has: ['meat'], art: 'chicken' }),
  c('turkey-mince', 'turkey mince', 'kalkkunan jauheliha', 'meat', [125, 20, 0, 5], { has: ['meat'], aliases: ['ground turkey', 'minced turkey'], art: 'meatball' }),
  c('beef-mince', 'lean beef mince', 'naudan jauheliha 10 %', 'meat', [170, 20, 0, 10], { has: ['meat'], aliases: ['beef mince', 'ground beef', 'minced beef', 'mince'], art: 'meatball' }),
  c('beef-strips', 'beef stir-fry strips', 'naudan suikaleet', 'meat', [120, 22, 0, 3.5], { has: ['meat'], aliases: ['beef strips', 'beef', 'steak'], art: 'beef' }),
  c('salmon', 'salmon fillet', 'lohifilee', 'fish', [200, 20, 0, 13], { units: { pcs: 150 }, has: ['fish'], aliases: ['salmon'], art: 'salmon' }),
  c('cold-smoked-salmon', 'cold-smoked salmon', 'kylmäsavulohi', 'fish', [180, 21, 0, 10.5], { units: { slice: 20 }, has: ['fish'], aliases: ['smoked salmon'], art: 'salmon' }),
  c('tuna-canned', 'canned tuna in water', 'tonnikala vedessä', 'canned', [105, 24, 0, 0.8], { units: { can: 130 }, has: ['fish'], aliases: ['canned tuna', 'tuna'], art: 'tuna' }),
  c('prawns', 'peeled prawns', 'kuoritut katkaravut', 'frozen', [80, 18, 0, 0.8], { has: ['fish'], aliases: ['prawns', 'shrimp'], art: 'salmon' }),
  // Dairy and eggs
  c('egg', 'egg', 'kananmuna', 'dairy', [140, 12.5, 0.5, 10], { units: { pcs: 57 }, has: ['egg'], art: 'egg' }),
  c('quark', 'fat-free quark', 'rasvaton maitorahka', 'dairy', [58, 10, 4, 0.2], { units: { pack: 250 }, has: ['dairy', 'lactose'], aliases: ['quark', 'rahka'], density: 1.03 }),
  c('skyr', 'lactose-free plain skyr', 'laktoositon maustamaton skyr', 'dairy', [62, 11, 4, 0.2], { has: ['dairy'], aliases: ['skyr'], density: 1.03 }),
  c('greek-yogurt', 'Greek yogurt', 'kreikkalainen jogurtti', 'dairy', [97, 6, 4, 6], { has: ['dairy', 'lactose'], aliases: ['yogurt', 'yoghurt'], density: 1.03 }),
  c('cottage-cheese', 'lactose-free cottage cheese', 'laktoositon raejuusto', 'dairy', [80, 13, 2, 2], { units: { pack: 200 }, has: ['dairy'], aliases: ['cottage cheese'] }),
  c('feta', 'salad cheese', 'salaattijuusto', 'dairy', [215, 15, 1, 17], { has: ['dairy', 'lactose'], aliases: ['feta'], art: 'cube' }),
  c('halloumi', 'halloumi', 'halloumi', 'dairy', [320, 22, 2, 25], { units: { pack: 200 }, has: ['dairy', 'lactose'], art: 'cube' }),
  c('grated-cheese', 'grated reduced-fat cheese', 'kevyt juustoraaste', 'dairy', [260, 29, 0, 16], { has: ['dairy'], aliases: ['grated cheese', 'cheddar', 'cheese'], density: 0.4 }),
  c('milk', 'milk', 'maito', 'dairy', [40, 3.4, 4.8, 1], { has: ['dairy', 'lactose'], density: 1.03 }),
  c('cream', 'lactose-free cooking cream', 'laktoositon ruokakerma', 'dairy', [160, 3, 4, 15], { has: ['dairy'], aliases: ['cooking cream', 'cream'] }),
  c('butter', 'butter', 'voi', 'dairy', [730, 0.6, 0.7, 81], { has: ['dairy', 'lactose'], density: 0.95 }),
  // Plant protein
  c('tofu', 'firm tofu', 'kiinteä tofu', 'produce', [135, 15, 1.5, 8], { units: { pack: 270 }, aliases: ['tofu'], art: 'tofu' }),
  c('soy-mince', 'dark soy mince', 'tumma soijarouhe', 'dry', [335, 50, 18, 1.5], { aliases: ['soy mince', 'textured soy', 'tvp'], density: 0.35 }),
  c('red-lentils', 'red lentils', 'punaiset linssit', 'dry', [340, 25, 50, 2], { aliases: ['lentils'], density: 0.85 }),
  c('black-beans', 'canned black beans', 'mustapavut', 'canned', [110, 7.5, 15, 0.7], { units: { can: 230 }, aliases: ['black beans'], art: 'blackbean' }),
  c('white-beans', 'canned white beans', 'valkoiset pavut', 'canned', [100, 7, 13, 0.6], { units: { can: 230 }, aliases: ['white beans', 'cannellini beans', 'butter beans'], art: 'whitebean' }),
  c('chickpeas', 'canned chickpeas', 'kikherneet', 'canned', [125, 7, 17, 2.5], { units: { can: 230 }, aliases: ['chickpeas', 'chickpea'], art: 'whitebean' }),
  // Vegetables, fruit, herbs
  c('potato', 'potato', 'peruna', 'produce', [77, 1.9, 16, 0.1], { units: { pcs: 90 }, aliases: ['new potatoes'], art: 'potato' }),
  c('cucumber', 'cucumber', 'kurkku', 'produce', [13, 0.7, 1.6, 0.1], { units: { pcs: 350 }, art: 'cucumber' }),
  c('tomato', 'tomato', 'tomaatti', 'produce', [20, 0.8, 3.3, 0.2], { units: { pcs: 90 }, art: 'tomato' }),
  c('cherry-tomato', 'cherry tomatoes', 'kirsikkatomaatti', 'produce', [25, 1, 4, 0.3], { units: { pcs: 12 }, art: 'tomato' }),
  c('onion', 'onion', 'sipuli', 'produce', [35, 1.2, 6, 0.1], { units: { pcs: 110 } }),
  c('red-onion', 'red onion', 'punasipuli', 'produce', [37, 1.2, 6.5, 0.1], { units: { pcs: 100 }, art: 'onion' }),
  c('spring-onion', 'spring onion', 'kevätsipuli', 'produce', [30, 1.8, 4, 0.2], { units: { pcs: 20 }, aliases: ['scallion', 'green onion'], art: 'herb' }),
  c('garlic', 'garlic', 'valkosipuli', 'produce', [130, 6, 25, 0.5], { units: { clove: 4, pcs: 40 } }),
  c('ginger', 'fresh ginger', 'tuore inkivääri', 'produce', [60, 1.7, 11, 0.7], { aliases: ['ginger'] }),
  c('carrot', 'carrot', 'porkkana', 'produce', [33, 0.6, 5.6, 0.2], { units: { pcs: 80 }, art: 'carrot' }),
  c('broccoli', 'broccoli', 'parsakaali', 'produce', [33, 3.5, 2.5, 0.4], { units: { pcs: 350 }, art: 'broccoli' }),
  c('bell-pepper', 'red pepper', 'punainen paprika', 'produce', [32, 1, 5.5, 0.3], { units: { pcs: 150 }, aliases: ['bell pepper', 'paprika pepper', 'pepper strips'], art: 'pepper' }),
  c('baby-spinach', 'baby spinach', 'babypinaatti', 'produce', [22, 2.8, 1, 0.5], { aliases: ['spinach'], density: 0.12, art: 'leaf' }),
  c('lettuce', 'romaine lettuce', 'roomansalaatti', 'produce', [16, 1.2, 1.5, 0.2], { units: { pcs: 200 }, aliases: ['lettuce', 'salad leaves'], art: 'leaf' }),
  c('white-cabbage', 'white cabbage', 'valkokaali', 'produce', [27, 1.2, 4.5, 0.1], { aliases: ['cabbage'], art: 'leaf' }),
  c('avocado', 'avocado', 'avokado', 'produce', [170, 2, 2, 17], { units: { pcs: 140 }, art: 'avocado' }),
  c('mushroom', 'button mushrooms', 'herkkusieni', 'produce', [22, 2.5, 1, 0.3], { units: { pcs: 15 }, aliases: ['mushrooms', 'mushroom'], art: 'mushroom' }),
  c('lemon', 'lemon', 'sitruuna', 'produce', [35, 0.8, 5, 0.3], { units: { pcs: 90 }, aliases: ['lemon juice'], art: 'lemon' }),
  c('lime', 'lime', 'lime', 'produce', [32, 0.6, 5, 0.2], { units: { pcs: 60 }, aliases: ['lime juice'], art: 'lime' }),
  c('banana', 'banana', 'banaani', 'produce', [90, 1.1, 20, 0.3], { units: { pcs: 120 } }),
  c('dill', 'fresh dill', 'tilli', 'produce', [40, 3.5, 4, 1], { units: { pack: 20 }, aliases: ['dill'], density: 0.15, art: 'herb' }),
  c('basil', 'fresh basil', 'basilika', 'produce', [30, 3, 2, 0.7], { units: { pack: 20 }, aliases: ['basil'], density: 0.15, art: 'leaf' }),
  c('coriander', 'fresh coriander', 'tuore korianteri', 'produce', [25, 2, 1, 0.5], { units: { pack: 20 }, aliases: ['coriander', 'cilantro'], density: 0.15, art: 'herb' }),
  c('parsley', 'fresh parsley', 'persilja', 'produce', [40, 3.5, 3, 0.8], { units: { pack: 20 }, aliases: ['parsley'], density: 0.15, art: 'herb' }),
  // Frozen
  c('bilberries', 'frozen bilberries', 'pakastemustikka', 'frozen', [50, 0.6, 9, 0.7], { aliases: ['bilberries', 'blueberries', 'bilberry', 'blueberry'], density: 0.6, art: 'bilberry' }),
  c('raspberries', 'frozen raspberries', 'pakastevadelma', 'frozen', [45, 1.2, 5, 0.6], { aliases: ['raspberries', 'raspberry'], density: 0.55, art: 'raspberry' }),
  c('lingonberries', 'frozen lingonberries', 'pakastepuolukka', 'frozen', [55, 0.5, 10, 0.7], { aliases: ['lingonberries', 'lingonberry'], density: 0.6, art: 'lingonberry' }),
  c('sweetcorn', 'frozen sweetcorn', 'pakastemaissi', 'frozen', [90, 3, 16, 1.3], { aliases: ['sweetcorn', 'corn'], density: 0.65, art: 'corn' }),
  c('peas', 'frozen peas', 'pakasteherne', 'frozen', [75, 5.5, 9, 0.5], { aliases: ['peas', 'pea'], density: 0.65, art: 'pea' }),
  // Bakery and dry goods
  c('rye-bread', 'rye bread', 'ruisleipä', 'bakery', [220, 8, 40, 1.5], { units: { slice: 35, pcs: 35 }, has: ['gluten'], art: 'bread' }),
  c('rye-crispbread', 'rye crispbread', 'näkkileipä', 'bakery', [335, 10, 61, 1.7], { units: { slice: 10, pcs: 10 }, has: ['gluten'], aliases: ['crispbread'], art: 'crumb' }),
  c('tortilla', 'wholegrain tortilla', 'täysjyvätortilla', 'bakery', [290, 9, 46, 6], { units: { pcs: 40 }, has: ['gluten'], aliases: ['tortillas'], art: 'flatbread' }),
  c('oats', 'rolled oats', 'kaurahiutale', 'dry', [365, 13, 55, 7.5], { has: ['gluten'], aliases: ['oats', 'oatmeal'], density: 0.4, art: 'crumb' }),
  c('basmati-rice', 'basmati rice', 'basmatiriisi', 'dry', [350, 8, 77, 1], { aliases: ['rice'], density: 0.85, art: 'rice' }),
  c('wholegrain-pasta', 'wholegrain pasta', 'täysjyväpasta', 'dry', [345, 13, 64, 2.5], { has: ['gluten'], aliases: ['pasta', 'spaghetti', 'penne'], art: 'pasta' }),
  c('corn-starch', 'corn starch', 'maissitärkkelys', 'dry', [350, 0.3, 86, 0.1], { aliases: ['cornflour', 'cornstarch'], density: 0.55 }),
  c('cocoa', 'cocoa powder', 'kaakaojauhe', 'dry', [350, 20, 14, 21], { aliases: ['cocoa'], density: 0.45 }),
  c('whey', 'vanilla whey protein', 'vaniljan makuinen heraproteiini', 'dry', [385, 75, 8, 6], { has: ['dairy', 'lactose'], aliases: ['whey', 'protein powder'], density: 0.4 }),
  c('almonds', 'almonds', 'manteli', 'dry', [600, 21, 8, 51], { density: 0.6, aliases: ['almond'], art: 'nut' }),
  c('pumpkin-seeds', 'pumpkin seeds', 'kurpitsansiemen', 'dry', [570, 30, 10, 46], { density: 0.6, art: 'pea' }),
  c('honey', 'honey', 'hunaja', 'dry', [320, 0.4, 79, 0], { has: ['honey'], density: 1.4 }),
  c('sugar', 'sugar', 'sokeri', 'dry', [400, 0, 100, 0], { density: 0.85 }),
  // Tins, sauces, oils
  c('crushed-tomatoes', 'crushed tomatoes', 'tomaattimurska', 'canned', [25, 1.3, 4, 0.2], { units: { can: 400 }, aliases: ['chopped tomatoes', 'canned tomatoes'] }),
  c('tomato-paste', 'tomato purée', 'tomaattipyree', 'canned', [90, 4.5, 15, 0.4], { aliases: ['tomato paste', 'tomato puree'], density: 1.1 }),
  c('coconut-milk', 'light coconut milk', 'kevyt kookosmaito', 'canned', [70, 0.8, 2, 6.5], { units: { can: 400 }, aliases: ['coconut milk'] }),
  c('salsa', 'tomato salsa', 'tomaattisalsa', 'canned', [35, 1.2, 6, 0.3], { aliases: ['salsa'] }),
  c('soy-sauce', 'soy sauce', 'soijakastike', 'other', [60, 8, 6, 0], { has: ['gluten'], density: 1.15 }),
  c('gochujang', 'gochujang', 'gochujang-tahna', 'other', [220, 5, 45, 2], { has: ['gluten'], density: 1.2 }),
  c('olive-oil', 'olive oil', 'oliiviöljy', 'other', [885, 0, 0, 100], { density: 0.92 }),
  c('rapeseed-oil', 'rapeseed oil', 'rypsiöljy', 'other', [885, 0, 0, 100], { aliases: ['canola oil', 'vegetable oil', 'oil'], density: 0.92 }),
  c('mustard', 'mustard', 'sinappi', 'other', [150, 5, 18, 6], { density: 1.05 }),
  c('capers', 'capers', 'kapris', 'canned', [25, 2, 2, 0.9], { density: 0.6, art: 'pea' }),
  c('stock-cube', 'vegetable stock cube', 'kasvisliemikuutio', 'spices', [230, 8, 25, 10], { units: { pcs: 10 }, has: ['gluten'], aliases: ['stock cube'] }),
  // Spices. Amounts are small, so nutrition is negligible and left at zero.
  c('salt', 'salt', 'suola', 'spices', [0, 0, 0, 0], { density: 1.2 }),
  c('black-pepper', 'black pepper', 'mustapippuri', 'spices', [0, 0, 0, 0], { density: 0.5, aliases: ['pepper', 'ground pepper'] }),
  c('curry-powder', 'curry powder', 'curryjauhe', 'spices', [0, 0, 0, 0], { density: 0.45, aliases: ['curry'] }),
  c('smoked-paprika', 'smoked paprika', 'savupaprikajauhe', 'spices', [0, 0, 0, 0], { density: 0.45, aliases: ['paprika powder', 'paprika'] }),
  c('cumin', 'ground cumin', 'juustokumina', 'spices', [0, 0, 0, 0], { density: 0.45, aliases: ['cumin'] }),
  c('oregano', 'dried oregano', 'kuivattu oregano', 'spices', [0, 0, 0, 0], { density: 0.2, aliases: ['oregano'] }),
  c('allspice', 'ground allspice', 'jauhettu maustepippuri', 'spices', [0, 0, 0, 0], { density: 0.45, aliases: ['allspice'] }),
  c('chilli-flakes', 'chilli flakes', 'chilihiutale', 'spices', [0, 0, 0, 0], { density: 0.35, aliases: ['chili flakes', 'chilli', 'chili'] }),
  c('water', 'water', 'vesi', 'other', [0, 0, 0, 0], { notBought: true }),
];

export const byId = new Map(CATALOGUE.map((i) => [i.id, i]));

/** Lower-case and reduce plurals so "Potatoes" and "potato" compare equal. */
export const normalise = (s) => String(s).toLowerCase().replace(/[’']/g, '').split(/[^\p{L}\p{N}%]+/u).filter(Boolean).map(singular).join(' ');
export function singular(w) {
  if (/(ss|us|is|as)$/.test(w) || w.length < 4) return w;
  if (/ies$/.test(w)) return w.slice(0, -3) + 'y';
  if (/(oes|ches|shes)$/.test(w)) return w.slice(0, -2);
  return w.replace(/s$/, '');
}

const index = CATALOGUE.flatMap((i) => [i.name, i.nameFi, ...i.aliases].map((a) => [normalise(a), i])).sort((a, b) => b[0].length - a[0].length);
const exact = new Map([...index].reverse());

/** Words that turn a catalogue word into a different food: "peanut butter" is not butter. */
const CHANGES_FOOD = new Set(['peanut', 'vegan', 'plant', 'coconut', 'soy', 'oat', 'almond', 'gluten', 'free', 'sour', 'cream', 'whipping', 'sweet', 'broth', 'stock', 'sausage', 'ham', 'bacon', 'cauliflower', 'noodle', 'flour', 'vinegar', 'chutney', 'jam', 'ketchup', 'juice', 'roll', 'cake', 'cracker', 'bread', 'milk', 'white', 'yolk', 'substitute', 'dairy', 'lactose', 'cayenne', 'jalapeno', 'sauce', 'nut', 'syrup']);

/** Find the catalogue entry for free text, or null when unsure. A wrong match gives wrong nutrition and diets. */
export function matchIngredient(text) {
  const n = normalise(text);
  if (!n) return null;
  if (exact.has(n)) return exact.get(n);
  for (const [alias, item] of index) {
    if (!` ${n} `.includes(` ${alias} `)) continue;
    const rest = ` ${n} `.replace(` ${alias} `, ' ').trim().split(' ').filter(Boolean);
    const known = new Set(normalise(`${item.name} ${item.aliases.join(' ')}`).split(' '));
    return rest.some((w) => CHANGES_FOOD.has(w) && !known.has(w)) ? null : item;
  }
  return null;
}
