import { SAMPLES } from './data/samples.js';
import { shared } from './store.js';
/** Everything in Discover: the shared library first, then the samples. */
export const library = () => [...shared(), ...SAMPLES];
