/**
 * IMPORTER: everything that turns a link or text into a recipe draft. Replace parts here, not in the views.
 *
 *   checkLink(text)                       -> { ok, url, platform } or { ok: false, reason }
 *   importFromLink(url, settings)         -> { recipe } when it could be read, or
 *                                            { needsText: true, known, reason } when the user must add the text
 *   importFromCaption(text, url, known)   -> recipe draft
 *
 * What is read, with public interfaces only and nothing to pay:
 *   Recipe websites  WordPress sites, through their public REST API. Other sites need the small
 *                    import server in /server, because browsers may not read other sites' pages.
 *   YouTube          Title and channel. The description too, once the user has added a free API key.
 *   TikTok           The creator's handle, from the link. TikTok's own link lookup has no caption.
 *   Instagram        Nothing. Its link lookup returns a player only.
 */
import { parseRecipeText } from './lib/parse.js';
import { findSchema, fromArticle, fromSchema, fromWprm, plain, schemaFromDocument } from './lib/web-recipe.js';
import { safeUrl } from './lib/recipe.js';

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
  if (on(host, 'youtube.com', 'youtu.be')) return youtubeId(url) ? { ok: true, url, platform: 'youtube' } : { ok: false, reason: 'notVideo' };
  return { ok: true, url, platform: 'website' };
}
export function youtubeId(url) {
  const u = new URL(url);
  const id = on(u.hostname, 'youtu.be') ? u.pathname.slice(1).split('/')[0] : u.pathname.match(/\/(?:shorts|live|embed)\/([\w-]+)/)?.[1] ?? u.searchParams.get('v');
  return id && /^[\w-]{3,}$/.test(id) ? id : null;
}

async function getJson(url, timeout = 12000) {
  try {
    const res = await fetch(url, { credentials: 'omit', signal: AbortSignal.timeout(timeout) });
    return res.ok && /json/.test(res.headers.get('content-type') ?? '') ? await res.json() : null;
  } catch { return null; }
}

async function fromWordPress(url) {
  const { origin, pathname, searchParams, hostname } = new URL(url);
  const parts = pathname.split('/').filter(Boolean).map((p) => { try { return decodeURIComponent(p); } catch { return p; } });
  const slug = parts.at(-1)?.replace(/\.html?$/, '');
  const id = searchParams.get('p');
  if (!slug && !id) return null;
  const query = `${id ? `include=${encodeURIComponent(id)}` : `slug=${encodeURIComponent(slug)}`}&_embed=author`;
  // Some blogs live in a folder: example.com/blog/my-recipe
  const roots = [origin, ...(parts.length > 1 ? [`${origin}/${encodeURIComponent(parts[0])}`] : [])];
  for (const root of roots) {
    const posts = await getJson(`${root}/wp-json/wp/v2/posts?${query}`);
    if (!Array.isArray(posts)) continue; // not WordPress, or its API is closed
    const post = posts[0] ?? (await getJson(`${root}/wp-json/wp/v2/pages?${query}`))?.[0];
    if (!post) continue;
    const author = plain(post._embedded?.author?.[0]?.name) || hostname.replace(/^www\./, '');
    const body = post.content?.rendered ?? '';
    const card = body.match(/wprm-recipe-container-(\d+)/)?.[1];
    if (card) {
      const data = await getJson(`${root}/wp-json/wp/v2/wprm_recipe/${card}`);
      if (data?.recipe?.ingredients?.length) return fromWprm(data.recipe, author);
    }
    const schema = findSchema(post.yoast_head_json?.schema);
    if (schema) return fromSchema(schema);
    const tags = (post.class_list ?? []).join(' ').replace(/-/g, ' ');
    return fromArticle(new DOMParser().parseFromString(body, 'text/html'), { title: plain(post.title?.rendered), author, tags });
  }
  return null;
}

/** Works only on the few sites that allow it, but costs nothing to try. */
async function fromPage(url) {
  try {
    const res = await fetch(url, { credentials: 'omit', signal: AbortSignal.timeout(10000) });
    if (!res.ok) return null;
    const schema = schemaFromDocument(new DOMParser().parseFromString(await res.text(), 'text/html'));
    return schema && fromSchema(schema);
  } catch { return null; }
}

async function fromServer(url, server) {
  const base = safeUrl(server);
  if (!base) return null;
  const schema = findSchema((await getJson(`${base.replace(/\/$/, '')}/?url=${encodeURIComponent(url)}`, 20000))?.recipe);
  return schema && fromSchema(schema);
}

async function fromYouTube(url, key) {
  const id = youtubeId(url);
  if (key) {
    const s = (await getJson(`https://www.googleapis.com/youtube/v3/videos?part=snippet&id=${id}&key=${encodeURIComponent(key)}`))?.items?.[0]?.snippet;
    if (s) {
      const r = parseRecipeText(`${s.title}\n${s.description}`);
      return r.ingredients.length >= 2 ? { recipe: { ...r, title: s.title, creator: { name: s.channelTitle, handle: '' } } } : { known: { title: s.title, creator: s.channelTitle }, reason: 'noRecipe' };
    }
  }
  const info = await getJson(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://www.youtube.com/watch?v=${id}`)}`);
  return { known: { title: info?.title ?? '', creator: info?.author_name ?? '' }, reason: key ? 'keyFailed' : 'noText' };
}

export async function importFromLink(link, { youtubeKey = '', importServer = '' } = {}) {
  const { ok, url, platform, reason } = checkLink(link);
  if (!ok) throw new Error(reason);
  const found = (recipe) => ({ recipe: { ...recipe, source: { type: 'import', platform, url, demo: false } } });
  const ask = (known = {}, why = 'noText') => ({ needsText: true, reason: why, known: { title: '', creator: '', ...known, url, platform } });
  if (platform === 'youtube') {
    const y = await fromYouTube(url, youtubeKey);
    return y.recipe ? found(y.recipe) : ask(y.known, y.reason);
  }
  if (platform === 'tiktok') return ask({ creator: new URL(url).pathname.match(/\/(@[\w.]+)/)?.[1] ?? '' });
  if (platform === 'instagram') return ask();
  const recipe = (importServer && await fromServer(url, importServer)) || await fromWordPress(url) || await fromPage(url);
  return recipe?.ingredients.length ? found(recipe) : ask({}, 'siteClosed');
}

export function importFromCaption(text, linkText = '', known = {}) {
  const link = checkLink(linkText || text);
  const r = parseRecipeText(text);
  // A video title from YouTube is more reliable than the first line of a description.
  if (known.title) r.title = known.title;
  if (known.creator) r.creator = { name: known.creator, handle: known.creator.startsWith('@') ? known.creator : '' };
  return { ...r, source: { type: 'caption', platform: link.ok ? link.platform : '', url: link.ok ? link.url : '', demo: false } };
}
