import { SAMPLES } from './data/samples.js';
import { getSaved, savedRecipes, shared } from './store.js';
/** Everything in Discover: the shared library first, then the samples. */
export const library = () => [...shared(), ...SAMPLES];
/** The user's own version of a recipe wins over the library's. */
export const everyRecipe = () => [...savedRecipes(), ...library().filter((r) => !getSaved(r.id))];
export const findRecipe = (id) => getSaved(id) ?? library().find((r) => r.id === id);
