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
  // Common in recipes from other sites
  c('pork-mince', 'pork mince', 'sianjauheliha', 'meat', [220, 18, 0, 16], { has: ['meat'], aliases: ['ground pork', 'minced pork'], art: 'meatball' }),
  c('mixed-mince', 'beef and pork mince', 'sika-nautajauheliha', 'meat', [225, 18, 0, 17], { has: ['meat'], aliases: ['jauheliha'], art: 'meatball' }),
  c('pork-fillet', 'pork fillet', 'porsaan sisäfilee', 'meat', [110, 22, 0, 2], { has: ['meat'], aliases: ['pork tenderloin', 'pork chop', 'pork loin', 'pork', 'possu'], art: 'chicken' }),
  c('bacon', 'bacon', 'pekoni', 'meat', [280, 16, 1, 24], { has: ['meat'], units: { slice: 15, pack: 140 }, aliases: ['streaky bacon'], art: 'beef' }),
  c('ham', 'ham', 'kinkku', 'meat', [105, 19, 1, 3], { has: ['meat'], units: { slice: 15 }, aliases: ['cooked ham', 'prosciutto'], art: 'salmon' }),
  c('sausage', 'sausage', 'makkara', 'meat', [250, 12, 4, 21], { has: ['meat'], units: { pcs: 80 }, aliases: ['sausages', 'chorizo', 'nakki'], art: 'beef' }),
  c('turkey-breast', 'turkey breast', 'kalkkunan rintafilee', 'meat', [105, 24, 0, 1], { has: ['meat'], aliases: ['turkey'], art: 'chicken' }),
  c('cod', 'cod fillet', 'turskafilee', 'fish', [78, 18, 0, 0.6], { has: ['fish'], units: { pcs: 130 }, aliases: ['cod', 'white fish', 'pollock', 'seiti', 'turska'], art: 'tuna' }),
  c('eggwhite', 'egg white', 'valkuainen', 'dairy', [48, 11, 0.7, 0], { has: ['egg'], density: 1.03, units: { pcs: 33 }, aliases: ['egg whites', 'munanvalkuainen'] }),
  c('whipping-cream', 'whipping cream', 'vispikerma', 'dairy', [335, 2, 3, 35], { has: ['dairy', 'lactose'], aliases: ['heavy cream', 'heavy whipping cream', 'double cream'] }),
  c('creme-fraiche', 'crème fraîche', 'ranskankerma', 'dairy', [290, 2.4, 3, 30], { has: ['dairy', 'lactose'], aliases: ['creme fraiche', 'sour cream', 'smetana', 'kermaviili'] }),
  c('cream-cheese', 'cream cheese', 'tuorejuusto', 'dairy', [230, 6, 4, 21], { has: ['dairy', 'lactose'], units: { pack: 200 }, aliases: ['philadelphia', 'maustamaton tuorejuusto'] }),
  c('mozzarella', 'mozzarella', 'mozzarella', 'dairy', [250, 18, 1, 19], { has: ['dairy', 'lactose'], density: 0.45, units: { pcs: 125 }, aliases: ['mozzarella cheese', 'shredded mozzarella'], art: 'cube' }),
  c('parmesan', 'parmesan', 'parmesaani', 'dairy', [400, 35, 0, 29], { has: ['dairy'], density: 0.4, aliases: ['parmesan cheese', 'parmigiano reggiano', 'parmesaanijuusto', 'pecorino'] }),
  c('ricotta', 'ricotta', 'ricotta', 'dairy', [150, 9, 4, 11], { has: ['dairy', 'lactose'], units: { pack: 250 }, aliases: ['ricotta cheese'], art: 'cube' }),
  c('buttermilk', 'buttermilk', 'piimä', 'dairy', [40, 3.3, 4.5, 1], { has: ['dairy', 'lactose'] }),
  c('yogurt-plain', 'plain yogurt', 'maustamaton jogurtti', 'dairy', [60, 4, 5, 2.5], { has: ['dairy', 'lactose'], aliases: ['natural yogurt', 'plain yoghurt'] }),
  c('oat-milk', 'oat drink', 'kaurajuoma', 'dairy', [45, 1, 6.5, 1.5], { has: ['gluten'], aliases: ['oat milk', 'kauramaito'] }),
  c('almond-milk', 'almond drink', 'mantelijuoma', 'dairy', [15, 0.5, 0.3, 1.2], { aliases: ['almond milk', 'unsweetened almond milk'] }),
  c('soy-milk', 'soy drink', 'soijajuoma', 'dairy', [38, 3.3, 1.5, 1.8], { aliases: ['soy milk', 'soya milk', 'soijamaito'] }),
  c('soy-yogurt', 'soy yogurt', 'soijajogurtti', 'dairy', [55, 4, 3, 2.5], { aliases: ['soya yogurt'] }),
  c('tempeh', 'tempeh', 'tempe', 'produce', [190, 19, 8, 11], { aliases: ['tempe'], art: 'tofu' }),
  c('kidney-beans', 'canned kidney beans', 'kidneypavut', 'canned', [105, 7.5, 14, 0.6], { units: { can: 240 }, aliases: ['kidney beans', 'red beans', 'pinto beans'], art: 'blackbean' }),
  c('green-lentils', 'green lentils', 'vihreät linssit', 'dry', [330, 24, 48, 1.5], { density: 0.85, aliases: ['brown lentils', 'black lentils'] }),
  c('edamame', 'edamame beans', 'edamamepavut', 'frozen', [125, 11, 8, 5], { density: 0.65, aliases: ['edamame', 'soijapapu'], art: 'pea' }),
  c('sweet-potato', 'sweet potato', 'bataatti', 'produce', [85, 1.6, 18, 0.1], { units: { pcs: 250 }, art: 'carrot' }),
  c('courgette', 'courgette', 'kesäkurpitsa', 'produce', [18, 1.2, 2.2, 0.3], { units: { pcs: 250 }, aliases: ['zucchini'], art: 'cucumber' }),
  c('aubergine', 'aubergine', 'munakoiso', 'produce', [25, 1, 4, 0.2], { units: { pcs: 300 }, aliases: ['eggplant'], art: 'mushroom' }),
  c('cauliflower', 'cauliflower', 'kukkakaali', 'produce', [25, 2, 3, 0.3], { density: 0.45, units: { pcs: 600 }, art: 'broccoli' }),
  c('celery', 'celery', 'lehtiselleri', 'produce', [14, 0.7, 1.6, 0.2], { units: { pcs: 40 }, aliases: ['celery stalk', 'celery rib', 'selleri'], art: 'leaf' }),
  c('leek', 'leek', 'purjo', 'produce', [30, 1.6, 5, 0.3], { units: { pcs: 200 }, aliases: ['purjosipuli'], art: 'leaf' }),
  c('green-beans', 'green beans', 'vihreät pavut', 'produce', [30, 1.9, 4, 0.2], { art: 'herb' }),
  c('kale', 'kale', 'lehtikaali', 'produce', [35, 3.3, 2, 0.8], { density: 0.12, aliases: ['cavolo nero'], art: 'leaf' }),
  c('rocket', 'rocket', 'rucola', 'produce', [25, 2.6, 2, 0.7], { density: 0.12, aliases: ['arugula'], art: 'leaf' }),
  c('chilli', 'fresh chilli', 'tuore chili', 'produce', [40, 2, 6, 0.4], { units: { pcs: 12 }, aliases: ['jalapeno', 'jalapeño', 'red chilli', 'red chili', 'chilipalko', 'chili pepper'], art: 'pepper' }),
  c('shallot', 'shallot', 'salottisipuli', 'produce', [45, 1.5, 8, 0.1], { units: { pcs: 25 }, art: 'onion' }),
  c('mint', 'fresh mint', 'minttu', 'produce', [45, 3.5, 5, 0.8], { density: 0.15, units: { pack: 20 }, aliases: ['mint'], art: 'leaf' }),
  c('chives', 'chives', 'ruohosipuli', 'produce', [30, 3, 2, 0.7], { density: 0.15, units: { pack: 20 }, art: 'herb' }),
  c('thyme-fresh', 'fresh thyme', 'tuore timjami', 'produce', [0, 0, 0, 0], { density: 0.15, units: { pack: 20 }, art: 'herb' }),
  c('rosemary-fresh', 'fresh rosemary', 'tuore rosmariini', 'produce', [0, 0, 0, 0], { density: 0.15, units: { pack: 20 }, art: 'herb' }),
  c('apple', 'apple', 'omena', 'produce', [45, 0.3, 10, 0.1], { units: { pcs: 150 } }),
  c('orange', 'orange', 'appelsiini', 'produce', [48, 0.9, 10, 0.1], { units: { pcs: 180 }, aliases: ['orange juice', 'orange zest'], art: 'lemon' }),
  c('strawberries', 'strawberries', 'mansikka', 'frozen', [40, 0.6, 8, 0.3], { density: 0.6, units: { pcs: 12 }, aliases: ['strawberry'], art: 'raspberry' }),
  c('mango', 'mango', 'mango', 'produce', [62, 0.7, 14, 0.3], { units: { pcs: 250 }, art: 'carrot' }),
  c('pineapple', 'pineapple', 'ananas', 'canned', [55, 0.5, 12, 0.1], { units: { can: 140 }, art: 'corn' }),
  c('berries', 'frozen mixed berries', 'marjasekoitus', 'frozen', [45, 0.9, 8, 0.6], { density: 0.6, aliases: ['mixed berries', 'berries', 'marja'], art: 'bilberry' }),
  c('flour', 'wheat flour', 'vehnäjauho', 'dry', [345, 11, 70, 1.5], { has: ['gluten'], density: 0.6, aliases: ['all purpose flour', 'plain flour', 'flour', 'vehnäjauhoja', 'vehnäjauhot'] }),
  c('spelt-flour', 'spelt flour', 'spelttijauho', 'dry', [340, 13, 65, 2.5], { has: ['gluten'], density: 0.6 }),
  c('almond-flour', 'almond flour', 'mantelijauho', 'dry', [610, 24, 7, 53], { density: 0.45, aliases: ['ground almond'] }),
  c('potato-starch', 'potato starch', 'perunajauho', 'dry', [340, 0.1, 84, 0.1], { density: 0.75, aliases: ['perunajauhoja'] }),
  c('breadcrumbs', 'breadcrumbs', 'korppujauho', 'dry', [370, 11, 72, 3], { has: ['gluten'], density: 0.45, aliases: ['bread crumbs', 'panko', 'panko breadcrumbs', 'breadcrumb', 'korppujauhoja'], art: 'crumb' }),
  c('rice-noodles', 'rice noodles', 'riisinuudeli', 'dry', [355, 7, 79, 0.6], { aliases: ['rice noodle', 'vermicelli', 'riisinuudelit'], art: 'pasta' }),
  c('egg-noodles', 'egg noodles', 'munanuudeli', 'dry', [355, 13, 68, 2.5], { has: ['gluten', 'egg'], aliases: ['noodles', 'noodle', 'ramen noodles', 'nuudeli'], art: 'pasta' }),
  c('pasta-white', 'durum pasta', 'pasta', 'dry', [355, 12, 72, 1.5], { has: ['gluten'], aliases: ['macaroni', 'rigatoni', 'fusilli', 'linguine', 'fettuccine', 'tagliatelle', 'orzo', 'makaroni', 'spagetti', 'lasagne sheets'], art: 'pasta' }),
  c('quinoa', 'quinoa', 'kvinoa', 'dry', [365, 14, 60, 6], { density: 0.8, art: 'rice' }),
  c('couscous', 'couscous', 'kuskus', 'dry', [355, 12, 70, 1.5], { has: ['gluten'], density: 0.75, art: 'rice' }),
  c('bulgur', 'bulgur', 'bulgur', 'dry', [345, 12, 65, 1.5], { has: ['gluten'], density: 0.75, aliases: ['bulgur wheat'], art: 'rice' }),
  c('jasmine-rice', 'jasmine rice', 'jasmiiniriisi', 'dry', [350, 7, 79, 0.6], { density: 0.85, aliases: ['arborio rice', 'sushi rice', 'brown rice', 'long grain rice', 'white rice', 'risottoriisi'], art: 'rice' }),
  c('rice-cooked', 'cooked rice', 'keitetty riisi', 'dry', [130, 2.6, 28, 0.3], { density: 0.75, aliases: ['cooked white rice', 'cooked brown rice', 'cooked basmati rice', 'cooked jasmine rice', 'leftover rice'], art: 'rice' }),
  c('bread-white', 'bread', 'leipä', 'bakery', [250, 9, 45, 3], { has: ['gluten'], units: { slice: 35, pcs: 60 }, aliases: ['sourdough bread', 'sourdough', 'white bread', 'toast', 'paahtoleipä', 'baguette', 'ciabatta'], art: 'bread' }),
  c('burger-bun', 'burger bun', 'sämpylä', 'bakery', [270, 9, 47, 5], { has: ['gluten'], units: { pcs: 60 }, aliases: ['hamburger bun', 'bun', 'brioche bun', 'pita bread', 'pita', 'pitaleipä'], art: 'flatbread' }),
  c('naan', 'naan bread', 'naanleipä', 'bakery', [290, 9, 50, 6], { has: ['gluten', 'dairy', 'lactose'], units: { pcs: 120 }, aliases: ['naan'], art: 'flatbread' }),
  c('corn-tortilla', 'corn tortilla', 'maissitortilla', 'bakery', [220, 5.5, 45, 3], { units: { pcs: 25 }, art: 'flatbread' }),
  c('granola', 'granola', 'granola', 'dry', [440, 10, 58, 17], { has: ['gluten', 'honey'], density: 0.45, aliases: ['muesli', 'mysli'], art: 'crumb' }),
  c('chia', 'chia seeds', 'chiansiemen', 'dry', [440, 17, 8, 31], { density: 0.7, aliases: ['chia seed', 'chiansiemeniä'] }),
  c('flaxseed', 'flaxseed', 'pellavansiemen', 'dry', [515, 20, 3, 42], { density: 0.6, aliases: ['flax seed', 'ground flaxseed', 'linseed'] }),
  c('sesame-seeds', 'sesame seeds', 'seesaminsiemen', 'dry', [600, 20, 10, 52], { density: 0.6, aliases: ['sesame seed', 'seesaminsiemeniä'] }),
  c('walnuts', 'walnuts', 'saksanpähkinä', 'dry', [680, 15, 7, 65], { density: 0.45, aliases: ['walnut'], art: 'nut' }),
  c('cashews', 'cashew nuts', 'cashewpähkinä', 'dry', [580, 18, 27, 44], { density: 0.55, aliases: ['cashew', 'cashews'], art: 'nut' }),
  c('peanuts', 'peanuts', 'maapähkinä', 'dry', [600, 26, 12, 49], { density: 0.6, aliases: ['peanut'], art: 'nut' }),
  c('hazelnuts', 'hazelnuts', 'hasselpähkinä', 'dry', [650, 15, 7, 61], { density: 0.55, aliases: ['hazelnut'], art: 'nut' }),
  c('peanut-butter', 'peanut butter', 'maapähkinävoi', 'dry', [610, 26, 13, 50], { density: 1.08 }),
  c('dark-chocolate', 'dark chocolate', 'tumma suklaa', 'dry', [560, 8, 38, 41], { has: ['dairy'], aliases: ['chocolate chips', 'chocolate', 'suklaa', 'taloussuklaa'], art: 'crumb' }),
  c('maple-syrup', 'maple syrup', 'vaahterasiirappi', 'dry', [260, 0, 67, 0], { density: 1.33, aliases: ['agave syrup', 'syrup', 'siirappi'] }),
  c('baking-powder', 'baking powder', 'leivinjauhe', 'dry', [0, 0, 0, 0], { density: 0.9, aliases: ['leivinjauhetta'] }),
  c('baking-soda', 'baking soda', 'ruokasooda', 'dry', [0, 0, 0, 0], { density: 0.95, aliases: ['bicarbonate of soda', 'soodaa'] }),
  c('yeast', 'dry yeast', 'kuivahiiva', 'dry', [0, 0, 0, 0], { density: 0.6, units: { pack: 11 }, aliases: ['yeast', 'instant yeast', 'active dry yeast', 'hiiva'] }),
  c('vanilla', 'vanilla extract', 'vaniljauute', 'dry', [0, 0, 0, 0], { aliases: ['vanilla', 'vanilla sugar', 'vaniljasokeri', 'vaniljasokeria'] }),
  c('gelatine', 'gelatine', 'liivate', 'dry', [0, 0, 0, 0], { has: ['meat'], units: { pcs: 2 }, aliases: ['gelatin'] }),
  c('coconut-oil', 'coconut oil', 'kookosöljy', 'other', [890, 0, 0, 99], { density: 0.92 }),
  c('sesame-oil', 'sesame oil', 'seesamiöljy', 'other', [885, 0, 0, 100], { density: 0.92, aliases: ['toasted sesame oil'] }),
  c('mayonnaise', 'mayonnaise', 'majoneesi', 'other', [700, 1, 2, 77], { has: ['egg'], density: 0.95, aliases: ['mayo'] }),
  c('ketchup', 'ketchup', 'ketsuppi', 'other', [100, 1.3, 22, 0.1], { density: 1.15 }),
  c('hot-sauce', 'hot sauce', 'chilikastike', 'other', [60, 1, 12, 0.5], { density: 1.05, aliases: ['sriracha', 'tabasco', 'chili sauce', 'sweet chilli sauce'] }),
  c('fish-sauce', 'fish sauce', 'kalakastike', 'other', [50, 9, 3, 0], { has: ['fish'], density: 1.2 }),
  c('oyster-sauce', 'oyster sauce', 'osterikastike', 'other', [90, 2, 20, 0.2], { has: ['fish', 'gluten'], density: 1.2 }),
  c('worcestershire', 'Worcestershire sauce', 'worcestershirekastike', 'other', [80, 1, 19, 0], { has: ['fish', 'gluten'], density: 1.15, aliases: ['worcester sauce'] }),
  c('tamari', 'gluten-free soy sauce', 'gluteeniton soijakastike', 'other', [60, 10, 5, 0], { density: 1.15, aliases: ['tamari', 'coconut aminos'] }),
  c('teriyaki', 'teriyaki sauce', 'teriyakikastike', 'other', [110, 5, 20, 0], { has: ['gluten'], density: 1.2, aliases: ['teriyaki', 'hoisin sauce'] }),
  c('miso', 'miso paste', 'misotahna', 'other', [200, 12, 25, 6], { has: ['gluten'], density: 1.1, aliases: ['miso'] }),
  c('tahini', 'tahini', 'tahini', 'other', [620, 20, 10, 55], { density: 1.05, aliases: ['seesamitahna'] }),
  c('pesto', 'pesto', 'pesto', 'other', [450, 5, 6, 45], { has: ['dairy'], aliases: ['basil pesto'] }),
  c('hummus', 'hummus', 'hummus', 'other', [250, 7, 12, 18], { density: 1.05 }),
  c('curry-paste', 'curry paste', 'currytahna', 'other', [130, 2.5, 12, 7], { has: ['fish'], aliases: ['red curry paste', 'green curry paste', 'punainen currytahna'] }),
  c('vinegar', 'vinegar', 'etikka', 'other', [20, 0, 0.6, 0], { aliases: ['white wine vinegar', 'red wine vinegar', 'apple cider vinegar', 'rice vinegar', 'balsamic vinegar', 'balsamic', 'viinietikka', 'balsamico', 'omenaviinietikka', 'riisiviinietikka'] }),
  c('wine', 'cooking wine', 'ruokaviini', 'other', [75, 0, 1, 0], { aliases: ['white wine', 'red wine', 'dry white wine', 'valkoviini', 'punaviini'] }),
  c('chicken-stock', 'chicken stock', 'kanaliemi', 'other', [8, 1, 0.5, 0.2], { has: ['meat', 'gluten'], aliases: ['chicken broth', 'bone broth', 'kanafondi'] }),
  c('beef-stock', 'beef stock', 'lihaliemi', 'other', [8, 1, 0.5, 0.2], { has: ['meat', 'gluten'], aliases: ['beef broth', 'lihafondi'] }),
  c('vegetable-stock', 'vegetable stock', 'kasvisliemi', 'other', [6, 0.3, 1, 0.1], { has: ['gluten'], aliases: ['vegetable broth', 'veggie broth', 'stock', 'broth', 'liemi', 'kasvisfondi'] }),
  c('sun-dried-tomato', 'sun-dried tomatoes', 'aurinkokuivattu tomaatti', 'canned', [210, 5, 15, 14], { density: 0.45, aliases: ['sun dried tomato'], art: 'tomato' }),
  c('passata', 'tomato passata', 'paseerattu tomaatti', 'canned', [32, 1.4, 5, 0.2], { aliases: ['tomato sauce', 'marinara sauce', 'marinara', 'passata', 'tomaattikastike'] }),
  c('olives', 'olives', 'oliivit', 'canned', [150, 1, 1, 16], { density: 0.6, units: { pcs: 4 }, aliases: ['olive', 'black olives', 'kalamata olives', 'oliivi'], art: 'bilberry' }),
  c('pickles', 'pickled gherkins', 'maustekurkku', 'canned', [25, 0.6, 5, 0.1], { units: { pcs: 35 }, aliases: ['pickles', 'pickle', 'gherkin', 'suolakurkku'], art: 'cucumber' }),
  c('protein-powder', 'unflavoured protein powder', 'maustamaton proteiinijauhe', 'dry', [380, 80, 6, 4], { has: ['dairy', 'lactose'], density: 0.4, aliases: ['protein powder', 'vanilla protein powder', 'chocolate protein powder', 'proteiinijauhe', 'proteiinijauhetta'] }),
  c('cinnamon', 'cinnamon', 'kaneli', 'spices', [0, 0, 0, 0], { density: 0.5, aliases: ['ground cinnamon', 'kanelia'] }),
  c('turmeric', 'turmeric', 'kurkuma', 'spices', [0, 0, 0, 0], { density: 0.5, aliases: ['ground turmeric', 'kurkumaa'] }),
  c('garlic-powder', 'garlic powder', 'valkosipulijauhe', 'spices', [0, 0, 0, 0], { density: 0.5, aliases: ['granulated garlic', 'valkosipulijauhetta'] }),
  c('onion-powder', 'onion powder', 'sipulijauhe', 'spices', [0, 0, 0, 0], { density: 0.5, aliases: ['sipulijauhetta'] }),
  c('garam-masala', 'garam masala', 'garam masala', 'spices', [0, 0, 0, 0], { density: 0.45 }),
  c('thyme', 'dried thyme', 'kuivattu timjami', 'spices', [0, 0, 0, 0], { density: 0.2, aliases: ['thyme', 'timjami', 'timjamia'] }),
  c('rosemary', 'dried rosemary', 'kuivattu rosmariini', 'spices', [0, 0, 0, 0], { density: 0.2, aliases: ['rosemary', 'rosmariini'] }),
  c('bay-leaf', 'bay leaf', 'laakerinlehti', 'spices', [0, 0, 0, 0], { units: { pcs: 0.3 }, aliases: ['bay leaves', 'laakerinlehteä'] }),
  c('nutmeg', 'ground nutmeg', 'muskottipähkinä', 'spices', [0, 0, 0, 0], { density: 0.45, aliases: ['nutmeg'] }),
  c('cayenne', 'cayenne pepper', 'cayennepippuri', 'spices', [0, 0, 0, 0], { density: 0.45, aliases: ['cayenne'] }),
  c('coriander-ground', 'ground coriander', 'jauhettu korianteri', 'spices', [0, 0, 0, 0], { density: 0.45 }),
  c('italian-seasoning', 'Italian seasoning', 'italialainen yrttiseos', 'spices', [0, 0, 0, 0], { density: 0.2, aliases: ['herbes de provence', 'mixed herbs', 'yrttiseos', 'dried basil'] }),
  c('chilli-powder', 'chilli powder', 'chilijauhe', 'spices', [0, 0, 0, 0], { density: 0.45, aliases: ['chili powder', 'chilijauhetta', 'taco seasoning', 'tacomauste'] }),
  c('water', 'water', 'vesi', 'other', [0, 0, 0, 0], { notBought: true }),
];

/** Everyday names, mostly Finnish, that recipes use for foods above. */
const EVERYDAY = {
  'chicken-breast': 'broilerin rintafilee,kananfilee,broileri,kana,broilerinfilee',
  'beef-mince': 'naudan jauheliha',
  'salmon': 'lohi,lohta,lohifileetä',
  'tuna-canned': 'tonnikala',
  'prawns': 'katkarapu,jättikatkarapu',
  'egg': 'muna,munaa,kananmunaa',
  'quark': 'maitorahka',
  'cottage-cheese': 'raejuusto',
  'feta': 'fetajuusto',
  'grated-cheese': 'juustoraaste,juusto',
  'cream': 'ruokakerma,kerma',
  'skyr': 'maustamaton skyr',
  'red-lentils': 'linssi',
  'black-beans': 'mustapapu,musta papu',
  'white-beans': 'valkoinen papu',
  'chickpeas': 'kikherne',
  'garlic': 'valkosipulinkynsi,valkosipulinkynttä,valkosipulin kynsi,valkosipulin kynttä',
  'ginger': 'inkivääri',
  'bell-pepper': 'paprika',
  'baby-spinach': 'pinaatti',
  'lettuce': 'salaatti,jäävuorisalaatti,iceberg lettuce,mixed greens,mixed salad',
  'cherry-tomato': 'minitomaatti,grape tomato',
  'mushroom': 'sieni,siitake,shiitake mushroom',
  'coriander': 'korianteri',
  'bilberries': 'mustikka',
  'raspberries': 'vadelma',
  'lingonberries': 'puolukka',
  'sweetcorn': 'maissi',
  'peas': 'herne',
  'tortilla': 'flour tortilla,wrap',
  'oats': 'kaurahiutaleita,old fashioned oats,quick oats',
  'basmati-rice': 'riisi',
  'honey': 'hunajaa',
  'sugar': 'granulated sugar,white sugar,brown sugar,fariinisokeri,powdered sugar,tomusokeri',
  'crushed-tomatoes': 'diced tomatoes,tinned tomatoes,tomato can',
  'coconut-milk': 'kookosmaito,full fat coconut milk',
  'olive-oil': 'extra virgin olive oil',
  'rapeseed-oil': 'rypsiöljyä,öljy,ruokaöljy,avocado oil,sunflower oil,neutral oil,cooking oil,cooking spray',
  'mustard': 'dijon mustard,dijon',
  'salt': 'kosher salt,sea salt,merisuola',
  'black-pepper': 'pippuri,white pepper,valkopippuri',
  'smoked-paprika': 'paprikajauhe',
  'cumin': 'jeera',
  'chilli-flakes': 'red pepper flakes,crushed red pepper',
  'almonds': 'slivered almond,almond flakes,mantelilastu',
  'whey': 'heraproteiini',
  'potato': 'perunaa',
  'stock-cube': 'liemikuutio,bouillon cube',
  'corn-starch': 'maizena,corn flour',
  'spring-onion': 'green onions',
  'wholegrain-pasta': 'whole wheat pasta',
  'water': 'vettä,hot water,ice',
};

export const byId = new Map(CATALOGUE.map((i) => [i.id, i]));

/** Lower-case and reduce plurals so "Potatoes" and "potato" compare equal. */
export const normalise = (s) => String(s).toLowerCase().replace(/[’']/g, '').split(/[^\p{L}\p{N}%]+/u).filter(Boolean).map(singular).join(' ');
export function singular(w) {
  if (/(ss|us|is|as)$/.test(w) || w.length < 4) return w;
  if (/ies$/.test(w)) return w.slice(0, -3) + 'y';
  if (/(oes|ches|shes)$/.test(w)) return w.slice(0, -2);
  return w.replace(/s$/, '');
}

for (const [id, names] of Object.entries(EVERYDAY)) byId.get(id).aliases.push(...names.split(','));

// Proper names come first, so they win over another food's everyday name.
const index = [(i) => [i.name, i.nameFi], (i) => i.aliases].flatMap((names) => CATALOGUE.flatMap((i) => names(i).map((a) => [normalise(a), i]))).sort((a, b) => b[0].length - a[0].length);
const exact = new Map([...index].reverse());

/** Words that turn a catalogue word into a different food: "peanut butter" is not butter. */
const CHANGES_FOOD = new Set(['peanut', 'vegan', 'plant', 'coconut', 'soy', 'oat', 'almond', 'gluten', 'free', 'sour', 'cream', 'whipping', 'sweet', 'broth', 'stock', 'sausage', 'ham', 'bacon', 'cauliflower', 'noodle', 'flour', 'vinegar', 'chutney', 'jam', 'ketchup', 'juice', 'roll', 'cake', 'cracker', 'bread', 'milk', 'white', 'yolk', 'substitute', 'dairy', 'lactose', 'sauce', 'nut', 'syrup', 'powder', 'seasoning', 'extract', 'paste', 'goat', 'blue', 'brie', 'mascarpone', 'vegaaninen', 'gluteeniton', 'laktoositon', 'maidoton', 'jauho', 'keitto']);

/** Finnish recipes inflect: "2 sipulia", "400 g perunaa". Allow a short ending after the word's stem. */
function matchFinnish(n) {
  const words = n.split(' ');
  if (words.some((w) => CHANGES_FOOD.has(w))) return null;
  for (const [alias, item] of index) {
    const parts = alias.split(' ');
    const same = (w, p) => p.length >= 4 && w.length >= p.length - 1 && w.length <= p.length + 3 && w.startsWith(p.slice(0, -1)) && /[aäeiouöytn]$/.test(w);
    if (parts.length <= words.length && words.some((_, at) => parts.every((p, i) => words[at + i] === p || (words[at + i] && same(words[at + i], p))))) return item;
  }
  return null;
}

/** Find the catalogue entry for free text, or null when unsure. A wrong match gives wrong nutrition and diets. */
export function matchIngredient(text) {
  const n = normalise(text);
  if (!n) return null;
  if (exact.has(n)) return exact.get(n);
  for (const [alias, item] of index) {
    if (!` ${n} `.includes(` ${alias} `)) continue;
    const rest = ` ${n} `.replace(` ${alias} `, ' ').trim().split(' ').filter(Boolean);
    const known = new Set(normalise(`${item.name} ${item.aliases.join(' ')}`).split(' '));
    // Cooked grains and beans weigh two to three times as much as the dry ones listed here.
    if (item.category === 'dry' && rest.includes('cooked')) return null;
    return rest.some((w) => CHANGES_FOOD.has(w) && !known.has(w)) ? null : item;
  }
  return matchFinnish(n);
}
