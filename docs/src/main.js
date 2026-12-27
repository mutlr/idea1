import { html } from './lib/html.js';
import { icon, logo } from './lib/icons.js';
import { load, persistent, onSaveError, shopping } from './store.js';
import { t } from './i18n/index.js';
import { $, $$, set, toast, clearOldToast } from './ui.js';
import * as discover from './views/discover.js';
import * as recipe from './views/recipe.js';
import * as importer from './views/import.js';
import * as mine from './views/mine.js';
import * as edit from './views/edit.js';
import * as list from './views/list.js';
import * as ai from './views/ai.js';
import * as account from './views/account.js';
import * as cloud from './cloud.js';

const ROUTES = { discover, recipe, import: importer, mine, add: { ...mine, mount: mine.mountAdd }, edit, list, ai, account };
const TABS = [['discover', 'discover'], ['import', 'import'], ['mine', 'mine'], ['list', 'list']];
const scroll = new Map();
let current = null, depth = 0;

const go = (hash, { replace = false } = {}) => (replace ? location.replace(hash) : (location.hash = hash));
const back = (fallback = '#/discover') => (depth > 1 ? history.back() : go(fallback, { replace: true }));
window.addEventListener('app:go', (e) => go(e.detail.hash, e.detail));
window.addEventListener('app:back', (e) => back(e.detail));
window.addEventListener('app:list', updateCount);

function updateCount() {
  const n = shopping().filter((i) => !i.checked).length;
  const el = $('#count');
  el.textContent = n || '';
  el.hidden = !n;
}

let popped = false;
window.addEventListener('popstate', () => { popped = true; });
function render() {
  const [, name = 'discover', id] = location.hash.split('/');
  const view = ROUTES[name] ?? discover;
  if (current) scroll.set(current, scrollY);
  const isBack = popped && scroll.has(location.hash) && navState() < depth;
  depth = navState();
  popped = false;
  $$('dialog').forEach((d) => d.close());
  clearOldToast();
  const root = document.createElement('main');
  root.id = 'view';
  root.className = `view-${name}`;
  root.tabIndex = -1;
  $('#view').replaceWith(root);
  view.mount(root, id ? decodeURIComponent(id) : undefined);
  const tab = name === 'add' ? 'mine' : ROUTES[name] ? name : 'discover';
  $$('#nav a').forEach((a) => (a.dataset.tab === tab ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
  document.body.dataset.view = name;
  const h = $('h1', root)?.textContent;
  document.title = h ? `${h} · ${t('app.name')}` : t('app.name');
  window.scrollTo(0, isBack ? scroll.get(location.hash) : 0);
  if (current) root.focus({ preventScroll: true });
  current = location.hash;
}
/** Number each history entry, so Back knows whether there is somewhere to go. */
function navState() {
  if (history.state?.n == null) history.replaceState({ n: depth + 1 }, '');
  return history.state.n;
}

async function start() {
  set($('#nav'), TABS.map(([tab, ic]) => html`<a href="#/${tab}" data-tab="${tab}">${icon(ic)}<span>${t(`nav.${tab}`)}</span>${tab === 'list' && html`<b id="count" hidden></b>`}</a>`).join(''));
  await load();
  onSaveError(() => toast(t('app.saveFailed')));
  // "Share" from TikTok, Instagram or YouTube on Android opens the app here.
  const q = new URLSearchParams(location.search);
  const signedIn = cloud.ready() ? await cloud.takeSignInLink(location.hash) : null;
  if (signedIn !== null) {
    // Also takes the sign-in out of the address and the history.
    history.replaceState(null, '', `${location.pathname}#/account`);
    toast(t(signedIn ? 'account.welcome' : 'cloud.err.link'));
  } else if (q.has('shared') || q.has('text')) {
    importer.receiveShare(...await takeShare(q));
    history.replaceState(null, '', `${location.pathname}#/import`);
  } else if (!location.hash) history.replaceState(null, '', '#/discover');
  updateCount();
  window.addEventListener('hashchange', render);
  render();
  if (cloud.ready()) {
    cloud.refreshLibrary().then((changed) => { if (changed) $('#view').dispatchEvent(new Event('library')); }).catch(() => {});
    if (cloud.session()) cloud.refreshMember().catch(() => {});
  }
  if (!persistent) toast(t('app.noStorage'));
}

/** The service worker keeps shared text and screenshots here until the app has started. */
async function takeShare(q) {
  if (q.has('text')) return [q.get('text')];
  try {
    const box = await caches.open('share-inbox');
    const text = await (await box.match('text'))?.text() ?? '';
    const images = [];
    for (const key of await box.keys()) if (/\/image-\d+$/.test(key.url)) images.push(await (await box.match(key)).blob());
    await caches.delete('share-inbox');
    return [text, images];
  } catch { return ['']; }
}

let installPrompt = null;
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installPrompt = e; document.body.classList.add('can-install'); });
window.addEventListener('appinstalled', () => document.body.classList.remove('can-install'));
document.addEventListener('click', async (e) => {
  if (!e.target.closest('[data-install]') || !installPrompt) return;
  installPrompt.prompt();
  await installPrompt.userChoice;
  installPrompt = null;
  document.body.classList.remove('can-install');
});

if ('serviceWorker' in navigator) window.addEventListener('load', async () => {
  try {
    const reg = await navigator.serviceWorker.register('sw.js');
    const offer = (w) => toast(t('app.update'), { label: t('app.reload'), sticky: true, run: () => {
      navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true });
      w.postMessage('activate');
    } });
    if (reg.waiting && navigator.serviceWorker.controller) offer(reg.waiting);
    reg.addEventListener('updatefound', () => {
      const w = reg.installing;
      w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) offer(w); });
    });
  } catch (e) { console.warn('Offline mode unavailable', e); }
});

start();
