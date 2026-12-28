import { checkLink, importFromCaption } from './importer.js';
import { recipeFromAi } from './lib/ai-recipe.js';
import * as cloud from './cloud.js';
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
/** The same, read by AI. Problems with the server are thrown. */
export async function readTextWithAi(text, link, type, known = {}) {
  if (!text.trim()) return 'captionEmpty';
  const answer = await cloud.aiRead(text);
  if (!answer) return 'captionNone';
  const found = checkLink(link || text);
  const r = recipeFromAi(answer, { title: known.title, creator: known.creator, ...(found.ok && { url: found.url, platform: found.platform }) });
  if (type) r.source.type = type;
  store.setDraft({ recipe: r, mode: 'review' });
  return null;
}
