/**
 * Kauha import server (optional). Runs on Cloudflare Workers' free plan.
 *
 * Browsers may not read other sites' pages, so this fetches one page, when a user asks,
 * and returns only the schema.org Recipe data that the site publishes in it.
 * It stores nothing, obeys robots.txt, and answers only the app's own address.
 */
const AGENT = 'KauhaRecipeImport/1.0';
const MAX_BYTES = 3_000_000;

export default {
  async fetch(request, env = {}) {
    const allowed = (env.APP_ORIGIN ?? 'https://mutlr.github.io').split(',');
    const origin = request.headers.get('origin') ?? '';
    const headers = { 'content-type': 'application/json; charset=utf-8', vary: 'origin', 'x-content-type-options': 'nosniff', ...(allowed.includes(origin) ? { 'access-control-allow-origin': origin } : {}) };
    const reply = (status, body) => new Response(JSON.stringify(body), { status, headers });
    if (request.method !== 'GET') return reply(405, { error: 'method' });
    if (!allowed.includes(origin)) return reply(403, { error: 'origin' });
    let url;
    try { url = new URL(new URL(request.url).searchParams.get('url')); } catch { return reply(400, { error: 'url' }); }
    if (!isPublic(url)) return reply(400, { error: 'url' });
    try {
      if (!(await robotsAllow(url))) return reply(403, { error: 'robots' });
      const res = await get(url);
      if (!res?.ok || !/html/.test(res.headers.get('content-type') ?? '')) return reply(502, { error: 'page' });
      const recipe = findRecipe(await limited(res));
      return recipe ? reply(200, { recipe }) : reply(404, { error: 'noRecipe' });
    } catch { return reply(502, { error: 'page' }); }
  },
};

/** Only ordinary public web addresses, never internal ones. */
export function isPublic(url) {
  const h = url.hostname.toLowerCase();
  return /^https?:$/.test(url.protocol) && !url.port && !url.username && /\.[a-z][a-z0-9-]+$/.test(h) && !/\.(local|localhost|internal|lan|home|arpa|test)$/.test(h);
}
/** Follows redirects by hand, so each address is checked. */
async function get(url) {
  for (let i = 0; i < 5; i++) {
    const res = await fetch(url.href, { redirect: 'manual', headers: { 'user-agent': AGENT, accept: 'text/html,text/plain;q=0.5' }, signal: AbortSignal.timeout(10000) });
    const next = res.status >= 300 && res.status < 400 && res.headers.get('location');
    if (!next) return res;
    url = new URL(next, url);
    if (!isPublic(url)) return null;
  }
  return null;
}
async function limited(res) {
  const reader = res.body.getReader(), chunks = [];
  for (let size = 0; size < MAX_BYTES;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value); size += value.length;
  }
  reader.cancel().catch(() => {});
  return new TextDecoder().decode(await new Blob(chunks).arrayBuffer());
}
async function robotsAllow(url) {
  const res = await get(new URL('/robots.txt', url)).catch(() => null);
  return !res?.ok || robotsCheck(await limited(res), url.pathname + url.search);
}
/** The rules for every robot ("*") or for this one. The longest matching rule wins. */
export function robotsCheck(text, path) {
  let applies = false, inRules = false, best = { length: -1, allow: true };
  for (const line of text.split(/\r?\n/)) {
    const m = line.replace(/#.*/, '').match(/^\s*([a-z-]+)\s*:\s*(.*?)\s*$/i);
    if (!m) continue;
    const key = m[1].toLowerCase(), value = m[2];
    if (key === 'user-agent') {
      if (inRules) { applies = false; inRules = false; }
      if (value === '*' || AGENT.toLowerCase().startsWith(value.toLowerCase())) applies = true;
    } else if (key === 'allow' || key === 'disallow') {
      inRules = true;
      if (!applies || !value) continue;
      const rule = new RegExp(`^${value.replace(/[.+?^{}()|[\]\\]/g, '\\$&').replace(/\*+/g, '.*').replace(/\$(?!$)/g, '\\$')}`);
      if (rule.test(path) && (value.length > best.length || (value.length === best.length && key === 'allow'))) best = { length: value.length, allow: key === 'allow' };
    }
  }
  return best.allow;
}
export function findRecipe(html) {
  for (const [, json] of html.matchAll(/<script[^>]*type\s*=\s*["']?application\/ld\+json["']?[^>]*>([\s\S]*?)<\/script>/gi)) {
    try { const hit = search(JSON.parse(json.trim())); if (hit) return hit; } catch { /* broken data: try the next block */ }
  }
  return null;
}
function search(node) {
  if (Array.isArray(node)) { for (const x of node) { const hit = search(x); if (hit) return hit; } return null; }
  if (!node || typeof node !== 'object') return null;
  if ([].concat(node['@type']).includes('Recipe')) return node;
  return search(node['@graph']) ?? search(node.mainEntity);
}
