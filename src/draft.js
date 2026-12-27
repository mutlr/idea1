import { importFromCaption } from './importer.js';
import * as store from './store.js';
/** Turns text into a draft for the editor. Returns a key for an error message, or null when it worked. */
export function readText(text, link, type, known) {
  if (!text.trim()) return 'captionEmpty';
  const r = importFromCaption(text, link, known);
  if (!r.ingredients.length && !r.steps.length) return 'captionNone';
  if (type) r.source.type = type;
  store.setDraft({ recipe: r, mode: 'review' });
  return null;
}
