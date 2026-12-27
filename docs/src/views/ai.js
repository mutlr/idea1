import { html } from '../lib/html.js';
import { icon } from '../lib/icons.js';
import { t } from '../i18n/index.js';
import * as cloud from '../cloud.js';
import * as store from '../store.js';
import { library } from '../library.js';
import { back } from '../nav.js';
import { $, set, card, empty } from '../ui.js';

// Kept so that coming back from a recipe shows the same answer.
const state = { query: '', results: null };

export function mount(root) {
  const open = cloud.ready() && cloud.isPlus();
  set(root, html`<header class="top"><button type="button" class="icon-btn" data-back aria-label="${t('common.back')}">${icon('back')}</button></header>
    <h1>${t('ai.title')}</h1><p class="lead">${t('ai.lead')}</p>
    ${open ? html`<form id="ask" novalidate><label class="field"><span>${t('ai.label')}</span><textarea rows="3" maxlength="400" enterkeyhint="search" placeholder="${t('ai.placeholder')}">${state.query}</textarea></label>
        <p class="error" role="alert"></p><button class="btn primary wide">${t('ai.go')}</button></form><div id="answer" aria-live="polite"></div>`
    : html`<ul class="examples">${['ex1', 'ex2', 'ex3'].map((k) => html`<li>“${t(`ai.${k}`)}”</li>`)}</ul>
      <div class="notice"><p>${t(!cloud.ready() ? 'ai.off' : cloud.session() ? 'ai.free' : 'ai.signedOut')}</p>${cloud.ready() && !cloud.session() && html`<div class="actions"><a class="btn small" href="#/account">${t('account.signIn')}</a></div>`}</div>`}`);
  $('[data-back]', root).onclick = () => back();
  // A plan bought or ended elsewhere shows up without signing in again.
  if (cloud.ready() && cloud.session()) cloud.refreshMember().then(() => { if (root.isConnected && cloud.isPlus() !== open) mount(root); }).catch(() => { if (root.isConnected && !cloud.session()) mount(root); });
  if (!open) return;

  const form = $('#ask', root), area = $('textarea', form), btn = $('button', form), err = $('.error', form);
  const show = () => {
    if (!state.results) return;
    set($('#answer', root), state.results.length ? html`<h2>${t('n.recipes', { n: state.results.length })}</h2><p class="hint">${t('ai.check')}</p><ul class="grid">${state.results.map(({ recipe, reason }) => card(recipe, reason))}</ul>` : empty(t('ai.none'), t('ai.noneHint')));
  };
  const fail = (key) => { err.textContent = key ? t(`cloud.err.${key}`) : ''; };
  area.oninput = () => { state.query = area.value; };
  area.onkeydown = (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); form.requestSubmit(); } };
  form.onsubmit = async (e) => {
    e.preventDefault();
    if (btn.disabled) return;
    if (!area.value.trim()) { fail('query'); area.focus(); return; }
    fail(null); area.blur(); btn.disabled = true; btn.textContent = t('ai.working');
    try {
      const saved = store.savedRecipes(), ids = new Set(saved.map((r) => r.id));
      state.results = await cloud.aiSearch(area.value.trim(), [...saved, ...library().filter((r) => !ids.has(r.id))]);
      if (root.isConnected) show();
    } catch (x) {
      if (!root.isConnected) return;
      if (x.reason === 'signin' || x.reason === 'plan') { if (x.reason === 'plan') await cloud.refreshMember().catch(() => {}); mount(root); return; }
      fail(['offline', 'limit', 'setup'].includes(x.reason) ? x.reason : 'ai');
    }
    btn.disabled = false; btn.textContent = t('ai.go');
  };
  show();
}
