/** 12 original sample recipes by fictional creators. Nutrition and diets come from the ingredient catalogue. */
import { ingredient, estimateNutrition, suggestDiets, makeRecipe } from '../lib/recipe.js';

const i = (catalogueId, amount, unit, note = '') => ingredient({ catalogueId, amount, unit, note });
const CREATORS = {
  leena: { name: 'Lifting Leena', handle: '@liftingleena.sample' },
  kattila: { name: 'The Green Kattila', handle: '@greenkattila.sample' },
  wille: { name: 'Weeknight Wille', handle: '@weeknightwille.sample' },
  hanna: { name: 'Harbour Hanna', handle: '@harbourhanna.sample' },
  reino: { name: 'Grandpa Reino', handle: '@grandpareino.sample' },
};
const sample = (id, creator, colour, title, cuisine, mealTypes, timeMinutes, servings, ingredients, steps) => makeRecipe({
  id: `sample-${id}`, title, creator: CREATORS[creator], source: { type: 'sample' }, colour, cuisine, mealTypes, timeMinutes, servings,
  ingredients, steps, diets: suggestDiets(ingredients), nutrition: estimateNutrition(ingredients, servings), createdAt: '2026-12-26T00:00:00.000Z',
});

export const SAMPLES = [
  sample('bilberry-quark', 'leena', 'lilac', 'Bilberry quark bowl with rye crunch', 'finnish', ['breakfast', 'snack'], 5, 1, [
    i('quark', 250, 'g'), i('milk', 2, 'tbsp'), i('whey', 1, 'tbsp'), i('bilberries', 1.5, 'dl'), i('rye-crispbread', 1, 'slice'), i('almonds', 1, 'tbsp', 'chopped'), i('honey', 1, 'tsp'),
  ], ['Whisk the quark, milk and whey until loose and smooth.', 'Microwave half the bilberries for 40 seconds so they burst and turn syrupy.', 'Swirl the warm berries through the quark and scatter the rest on top.', 'Crumble over the crispbread and almonds, then drizzle with honey. Eat while the crumbs are still crisp.']),
  sample('rye-toast', 'reino', 'cloudberry', 'Loaded rye toast with egg and smoked salmon', 'finnish', ['breakfast', 'lunch'], 12, 1, [
    i('rye-bread', 2, 'slice'), i('egg', 2, 'pcs'), i('cottage-cheese', 100, 'g'), i('cold-smoked-salmon', 50, 'g'), i('cucumber', 50, 'g'), i('dill', 1, 'tbsp', 'chopped'), i('black-pepper', 1, 'pinch'),
  ], ['Lower the eggs into boiling water and cook for 7 minutes. Cool them under the tap and peel.', 'Toast the rye bread until the edges go crisp.', 'Spread the cottage cheese right to the edges, then add cucumber slices and the salmon.', 'Halve the eggs, set them on top and finish with dill and black pepper.']),
  sample('egg-muffins', 'leena', 'sky', 'Freezer-friendly pepper and egg muffins', 'american', ['snack', 'breakfast'], 30, 6, [
    i('egg', 6, 'pcs'), i('cottage-cheese', 200, 'g'), i('grated-cheese', 60, 'g'), i('bell-pepper', 1, 'pcs', 'finely diced'), i('baby-spinach', 60, 'g'), i('spring-onion', 2, 'pcs'), i('smoked-paprika', 1, 'tsp'), i('salt', 0.5, 'tsp'),
  ], ['Heat the oven to 180 °C and grease a 12-hole muffin tin.', 'Whisk the eggs with the cottage cheese, paprika and salt.', 'Divide the pepper, spinach and spring onion between the holes and pour the egg mixture over.', 'Top with the grated cheese and bake for 18–20 minutes, until set in the middle.', 'Cool for 5 minutes before lifting them out. Two muffins make one serving.']),
  sample('dill-salmon', 'hanna', 'spruce', 'Oven salmon with dill potatoes', 'finnish', ['dinner'], 40, 2, [
    i('salmon', 350, 'g'), i('potato', 500, 'g', 'small'), i('skyr', 150, 'g'), i('cucumber', 0.5, 'pcs'), i('dill', 1, 'pack'), i('lemon', 1, 'pcs'), i('mustard', 1, 'tsp'), i('salt', 1, 'tsp'),
  ], ['Heat the oven to 200 °C. Put the potatoes on to boil in salted water.', 'Lay the salmon skin-side down in a dish, season it and cover with lemon slices.', 'Bake for 15–18 minutes, until the thickest part flakes.', 'Grate the cucumber, squeeze it dry and stir it into the skyr with the mustard and half the dill.', 'Drain the potatoes, crush them lightly and toss with the remaining dill. Serve with the salmon and sauce.']),
  sample('turkey-meatballs', 'reino', 'lingon', 'Turkey meatballs with lingonberry and mash', 'finnish', ['dinner'], 45, 4, [
    i('turkey-mince', 800, 'g'), i('rye-crispbread', 4, 'slice', 'crushed'), i('egg', 1, 'pcs'), i('onion', 1, 'pcs', 'grated'), i('allspice', 1, 'tsp'), i('salt', 1.5, 'tsp'), i('potato', 800, 'g'), i('milk', 1.5, 'dl'), i('cream', 1, 'dl'), i('lingonberries', 2, 'dl'), i('parsley', 2, 'tbsp', 'chopped'),
  ], ['Soak the crushed crispbread in half the milk for 10 minutes. Heat the oven to 225 °C.', 'Mix in the mince, egg, onion, allspice and salt. Roll into about 28 balls with wet hands.', 'Bake on a lined tray for 15 minutes, until browned and cooked through.', 'Boil the potatoes until soft, then mash them with the rest of the milk.', 'Warm the cream in a pan with the juices from the tray and simmer for 3 minutes.', 'Serve with the thawed lingonberries and parsley.']),
  sample('burrito-bowl', 'wille', 'cloudberry', 'Smoky chicken burrito bowl', 'mexican', ['lunch', 'dinner'], 35, 2, [
    i('chicken-breast', 400, 'g'), i('basmati-rice', 120, 'g'), i('black-beans', 1, 'can'), i('sweetcorn', 1, 'dl'), i('avocado', 0.5, 'pcs'), i('salsa', 1, 'dl'), i('lime', 1, 'pcs'), i('rapeseed-oil', 2, 'tsp'), i('smoked-paprika', 2, 'tsp'), i('cumin', 1, 'tsp'), i('garlic', 2, 'clove'),
  ], ['Cook the rice following the packet.', 'Coat the chicken in the oil, paprika, cumin and crushed garlic.', 'Fry for 6 minutes on each side until cooked through, then rest and slice it.', 'Warm the rinsed beans and corn in the same pan to pick up the spices.', 'Fill two bowls with rice and arrange everything on top. Finish with salsa, avocado and lime.']),
  sample('lentil-tofu-curry', 'kattila', 'spruce', 'Red lentil curry with golden tofu', 'indian', ['dinner', 'lunch'], 35, 4, [
    i('tofu', 540, 'g'), i('red-lentils', 250, 'g'), i('coconut-milk', 1, 'can'), i('crushed-tomatoes', 1, 'can'), i('water', 5, 'dl'), i('onion', 1, 'pcs'), i('garlic', 3, 'clove'), i('ginger', 1, 'tbsp', 'grated'), i('curry-powder', 2, 'tbsp'), i('baby-spinach', 100, 'g'), i('rapeseed-oil', 1, 'tbsp'), i('coriander', 1, 'pack'), i('salt', 1, 'tsp'),
  ], ['Press the tofu dry, cut it into cubes and fry in the oil until golden on every side. Set aside.', 'Soften the diced onion in the same pan, then add the garlic, ginger and curry powder for a minute.', 'Add the lentils, tomatoes, coconut milk, water and salt. Simmer for 18 minutes, stirring now and then.', 'Fold in the spinach until it wilts.', 'Top with the tofu and torn coriander.']),
  sample('soy-bolognese', 'kattila', 'lingon', 'Pantry soy mince bolognese', 'italian', ['dinner'], 30, 3, [
    i('soy-mince', 120, 'g'), i('wholegrain-pasta', 240, 'g'), i('crushed-tomatoes', 1, 'can'), i('tomato-paste', 2, 'tbsp'), i('mushroom', 200, 'g'), i('onion', 1, 'pcs'), i('carrot', 1, 'pcs'), i('garlic', 2, 'clove'), i('soy-sauce', 1, 'tbsp'), i('olive-oil', 1, 'tbsp'), i('oregano', 2, 'tsp'), i('basil', 1, 'pack'), i('water', 3, 'dl'),
  ], ['Chop the mushrooms, onion and carrot finely. Fry in the oil until they start to brown.', 'Stir in the garlic, tomato purée and oregano for a minute.', 'Add the dry soy mince, tomatoes, soy sauce and water. Simmer for 15 minutes until thick.', 'Cook the pasta and save a splash of its water.', 'Toss the pasta through the sauce, loosening it with the pasta water, and top with basil.']),
  sample('tuna-bean-salad', 'hanna', 'sky', 'Ten-minute tuna and white bean salad', 'mediterranean', ['lunch'], 10, 2, [
    i('tuna-canned', 2, 'can'), i('white-beans', 1, 'can'), i('cherry-tomato', 200, 'g'), i('red-onion', 0.5, 'pcs'), i('lettuce', 1, 'pcs'), i('capers', 1, 'tbsp'), i('lemon', 0.5, 'pcs'), i('olive-oil', 1, 'tbsp'), i('parsley', 3, 'tbsp', 'chopped'),
  ], ['Slice the onion very thinly and let it sit in the lemon juice while you prepare the rest.', 'Rinse the beans, drain the tuna and halve the tomatoes.', 'Stir the oil and capers into the onion to make a dressing.', 'Toss everything with the parsley and pile it on torn lettuce.']),
  sample('beef-broccoli', 'wille', 'cloudberry', 'Better-than-takeaway beef and broccoli', 'chinese', ['dinner'], 25, 2, [
    i('beef-strips', 350, 'g'), i('broccoli', 1, 'pcs'), i('basmati-rice', 130, 'g'), i('soy-sauce', 3, 'tbsp'), i('corn-starch', 1, 'tbsp'), i('honey', 1, 'tsp'), i('ginger', 1, 'tbsp', 'grated'), i('garlic', 3, 'clove'), i('rapeseed-oil', 1, 'tbsp'), i('spring-onion', 2, 'pcs'), i('water', 1, 'dl'),
  ], ['Put the rice on to cook.', 'Toss the beef with the corn starch and a third of the soy sauce.', 'Sear the beef in very hot oil in two batches, 2 minutes each. Set aside.', 'Fry the broccoli florets for 3 minutes, then add the ginger and garlic.', 'Pour in the water, honey and remaining soy sauce. Return the beef and cook until glossy.', 'Serve over the rice with sliced spring onion.']),
  sample('raspberry-skyr', 'leena', 'lilac', 'Whipped raspberry and cocoa skyr', 'other', ['dessert', 'snack'], 5, 2, [
    i('skyr', 400, 'g'), i('raspberries', 2, 'dl', 'Finnish'), i('cocoa', 1, 'tbsp'), i('honey', 1, 'tbsp'), i('almonds', 1, 'tbsp', 'chopped'),
  ], ['Blend half the skyr with the still-frozen raspberries and half the honey until thick and pink.', 'Whisk the cocoa and the rest of the honey into the remaining skyr.', 'Spoon the two into glasses in layers and top with almonds.']),
  sample('chicken-skewers', 'wille', 'sky', 'Lemon chicken skewers with cucumber yogurt', 'greek', ['dinner'], 60, 3, [
    i('chicken-breast', 700, 'g'), i('greek-yogurt', 200, 'g'), i('cucumber', 0.5, 'pcs'), i('cherry-tomato', 250, 'g'), i('red-onion', 1, 'pcs'), i('lemon', 1, 'pcs'), i('olive-oil', 1, 'tbsp'), i('garlic', 3, 'clove'), i('oregano', 1, 'tbsp'), i('tortilla', 3, 'pcs'), i('salt', 1, 'tsp'),
  ], ['Cube the chicken and mix with the lemon juice, oil, oregano, salt and two thirds of the garlic. Chill for 30 minutes.', 'Grate the cucumber, squeeze it dry and stir into the yogurt with the remaining garlic.', 'Thread the chicken, onion wedges and tomatoes onto skewers. Heat the grill or oven to 225 °C.', 'Cook for 12–15 minutes, turning once, until the chicken is done all the way through.', 'Warm the tortillas and serve with the skewers and cucumber yogurt.']),
];
