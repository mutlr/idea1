/** Shared pieces of interface. */
import { html, trusted } from './lib/html.js';
import { icon } from './lib/icons.js';
import { recipeArt } from './lib/art.js';
import { t, language } from './i18n/index.js';

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
export const set = (el, content) => { el.innerHTML = String(content); };

const isShared = (r) => r.id.startsWith('lib-');
export const badge = (r) => (isShared(r) && /^(youtube|tiktok|instagram)$/.test(r.source.platform) ? html`<span class="badge">${t(`platform.${r.source.platform}`)}</span>` : r.source.type === 'sample' ? html`<span class="badge">${t('badge.sample')}</span>` : r.source.demo ? html`<span class="badge demo">${t('badge.demo')}</span>` : '');

export function card(r, reason = '') {
  const n = r.nutrition;
  return html`<li><a class="card" href="#/recipe/${r.id}">
    <span class="card-art">${recipeArt(r)}${badge(r)}</span>
    <span class="card-title">${r.title}</span>
    ${r.creator.name && html`<span class="card-by">${r.creator.name}</span>`}
    ${n.protein != null && html`<span class="card-protein">${t('n.protein', { n: n.protein })}</span>`}
    <span class="card-meta">${[n.calories != null && t('n.kcal', { n: n.calories }), r.timeMinutes && t('n.min', { n: r.timeMinutes })].filter(Boolean).join(' · ')}</span>
    ${typeof reason === 'string' && reason && html`<span class="card-reason">${reason}</span>`}
  </a></li>`;
}

/** A group of toggle chips backed by real radio buttons or checkboxes. */
export const choices = (name, options, selected, { multi = false, label } = {}) => html`<div class="choices" role="group" aria-label="${label}">${options.map(([value, text]) => html`
  <label class="choice"><input type="${multi ? 'checkbox' : 'radio'}" name="${name}" value="${value}" ${(multi ? selected.includes(value) : String(selected ?? '') === String(value)) ? trusted('checked') : ''}><span>${text}</span></label>`)}</div>`;
export const picked = (root, name) => $$(`input[name="${name}"]:checked`, root).map((i) => i.value);

export const empty = (title, hint, action = '') => html`<div class="empty"><h2>${title}</h2><p>${hint}</p>${action}</div>`;

let timer, shownAt = 0, sticky = false;
export function toast(text, action) {
  const el = $('#toast');
  clearTimeout(timer);
  shownAt = Date.now(); sticky = Boolean(action?.sticky);
  set(el, html`<span>${text}</span>${action && html`<button type="button">${action.label}</button>`}`);
  el.classList.add('on');
  if (action) $('button', el).onclick = () => { hideToast(); action.run(); };
  if (!action?.sticky) timer = setTimeout(hideToast, action ? 6000 : 3500);
}
export const hideToast = () => $('#toast').classList.remove('on');
/** Moving to another screen clears old messages, but not one shown by the move itself. */
export const clearOldToast = () => { if (!sticky && Date.now() - shownAt > 600) hideToast(); };

export const euros = (n) => new Intl.NumberFormat(language() === 'fi' ? 'fi-FI' : 'en-IE', { style: 'currency', currency: 'EUR' }).format(n);

/** "2 cloves", "400 g", or just "3" for things counted one by one. */
export const quantity = (q) => (q.unit && q.unit !== 'pcs' ? `${q.amount} ${t(`unit.${q.unit}`, { n: /^(1|[¼½¾⅓⅔])$/.test(q.amount) ? 1 : 2 })}` : q.amount);

/** Bottom sheet built on <dialog>, so focus and the Android back gesture work. */
export function sheet(title, body, mount) {
  const d = document.createElement('dialog');
  d.className = 'sheet';
  d.setAttribute('aria-label', title);
  set(d, html`<div class="sheet-head"><h2>${title}</h2><button type="button" class="icon-btn" data-close aria-label="${t('common.close')}">${icon('close')}</button></div>${body}`);
  document.body.append(d);
  d.addEventListener('click', (e) => { if (e.target === d || e.target.closest('[data-close]')) d.close(); });
  d.addEventListener('close', () => d.remove());
  mount?.(d);
  d.showModal();
  return d;
}
